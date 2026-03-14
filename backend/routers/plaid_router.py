"""
Plaid integration router: link token creation, token exchange, sync.
"""

import json
from datetime import date as date_type
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db
from services import plaid_service, categorization, llm_categorization

router = APIRouter(prefix="/api/plaid", tags=["plaid"])


def _sync_item(db: Session, item: models.PlaidItem) -> schemas.SyncResponse:
    """
    Core sync logic for one PlaidItem.
    Syncs accounts and transactions, updates balances.
    """
    # ── 1. Sync accounts ────────────────────────────────────────────────────
    try:
        plaid_accounts = plaid_service.get_accounts(item.access_token)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Plaid accounts fetch failed: {exc}")

    accounts_updated = 0
    for pa in plaid_accounts:
        acct = (
            db.query(models.Account)
            .filter(models.Account.plaid_account_id == pa["account_id"])
            .first()
        )
        balances = pa.get("balances", {})
        current_balance = balances.get("current") or 0.0
        available_balance = balances.get("available")

        if acct is None:
            acct = models.Account(
                plaid_item_id=item.id,
                plaid_account_id=pa["account_id"],
                name=pa.get("name", "Unknown"),
                official_name=pa.get("official_name"),
                type=pa.get("type", "depository"),
                subtype=pa.get("subtype"),
                mask=pa.get("mask"),
                current_balance=current_balance,
                available_balance=available_balance,
                iso_currency_code=balances.get("iso_currency_code", "USD"),
            )
            db.add(acct)
        else:
            acct.current_balance = current_balance
            acct.available_balance = available_balance
            acct.name = pa.get("name", acct.name)
        accounts_updated += 1

    # ── 1b. Investment holdings (total portfolio value) ──────────────────────
    try:
        inv_data = plaid_service.get_investment_holdings(item.access_token)
        # Build a map of account_id → total current value from holdings
        holdings_by_account: dict = {}
        for holding in inv_data.get("holdings", []):
            acct_id = holding.get("account_id")
            qty = holding.get("quantity", 0) or 0
            price = holding.get("institution_price") or holding.get("close_price") or 0
            value = qty * price
            holdings_by_account[acct_id] = holdings_by_account.get(acct_id, 0) + value

        for acct_id, total_value in holdings_by_account.items():
            acct = (
                db.query(models.Account)
                .filter(models.Account.plaid_account_id == acct_id)
                .first()
            )
            if acct and acct.type == "investment":
                acct.current_balance = total_value
    except Exception:
        # Investment holdings may not be available for all items – silently skip
        pass

    db.flush()

    # Build a map from plaid_account_id → db account id
    account_map = {}
    for acct in db.query(models.Account).filter(models.Account.plaid_item_id == item.id).all():
        account_map[acct.plaid_account_id] = acct.id

    # ── 2. Sync transactions ────────────────────────────────────────────────
    try:
        sync_result = plaid_service.sync_transactions(item.access_token, item.cursor)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Plaid transactions sync failed: {exc}")

    added_count = 0
    modified_count = 0
    removed_count = 0

    # Removed
    for removed_txn in sync_result["removed"]:
        txn_id = removed_txn.get("transaction_id")
        existing = (
            db.query(models.Transaction)
            .filter(models.Transaction.plaid_transaction_id == txn_id)
            .first()
        )
        if existing:
            db.delete(existing)
            removed_count += 1

    # Build account_type map for transfer detection
    account_type_map = {}
    for acct in db.query(models.Account).filter(models.Account.plaid_item_id == item.id).all():
        account_type_map[acct.plaid_account_id] = acct.type

    def _upsert_transaction(pt, is_new: bool) -> bool:
        nonlocal added_count, modified_count

        plaid_acct_id = pt.get("account_id")
        db_account_id = account_map.get(plaid_acct_id)
        if db_account_id is None:
            return False

        txn_id = pt.get("transaction_id")
        amount = pt.get("amount", 0.0)  # positive=expense, negative=income per Plaid
        name = pt.get("name") or pt.get("merchant_name") or "Unknown"
        merchant_name = pt.get("merchant_name")
        txn_date_raw = pt.get("date")
        if isinstance(txn_date_raw, str):
            from datetime import datetime as dt_module
            txn_date = dt_module.strptime(txn_date_raw, "%Y-%m-%d").date()
        elif txn_date_raw is None:
            from datetime import datetime as dt_module
            txn_date = dt_module.utcnow().date()
        else:
            txn_date = txn_date_raw

        plaid_cat = plaid_service.format_plaid_category(
            pt.get("category") or pt.get("personal_finance_category", {}).get("detailed")
        )

        # Detect internal transfers (CC payments, savings moves) using account type
        acct_type = account_type_map.get(plaid_acct_id, "depository")
        transfer_flag = categorization.is_transfer_transaction(name, plaid_cat, acct_type)

        existing = (
            db.query(models.Transaction)
            .filter(models.Transaction.plaid_transaction_id == txn_id)
            .first()
        )

        if existing and existing.is_manual_category:
            # User manually set category – don't overwrite it
            existing.amount = amount
            existing.is_pending = pt.get("pending", False)
            existing.merchant_name = merchant_name
            existing.is_transfer = transfer_flag
            modified_count += 1
            return True

        salary_flag = categorization.is_salary(amount, name, plaid_cat)
        custom_category = categorization.categorize_transaction(
            name=name,
            plaid_category=plaid_cat,
            amount=amount,
            merchant_name=merchant_name,
        )

        if existing:
            existing.amount = amount
            existing.name = name
            existing.merchant_name = merchant_name
            existing.plaid_category = plaid_cat
            existing.is_pending = pt.get("pending", False)
            existing.category = custom_category
            existing.is_salary = salary_flag
            existing.is_transfer = transfer_flag
            modified_count += 1
        else:
            txn = models.Transaction(
                plaid_transaction_id=txn_id,
                account_id=db_account_id,
                amount=amount,
                date=txn_date,
                name=name,
                merchant_name=merchant_name,
                category=custom_category,
                plaid_category=plaid_cat,
                is_pending=pt.get("pending", False),
                is_salary=salary_flag,
                is_transfer=transfer_flag,
            )
            db.add(txn)
            added_count += 1
        return True

    for pt in sync_result["added"]:
        _upsert_transaction(pt, True)

    for pt in sync_result["modified"]:
        _upsert_transaction(pt, False)

    # ── 3. LLM fallback: reclassify "Other" transactions ─────────────────────
    other_txns = (
        db.query(models.Transaction)
        .join(models.Account, models.Account.id == models.Transaction.account_id)
        .filter(
            models.Account.plaid_item_id == item.id,
            models.Transaction.category == "Other",
            models.Transaction.is_manual_category == False,  # noqa: E712
        )
        .all()
    )

    if other_txns:
        txn_dicts = [
            {
                "id": t.id,
                "name": t.name,
                "merchant_name": t.merchant_name,
                "amount": t.amount,
                "plaid_category": t.plaid_category,
            }
            for t in other_txns
        ]
        new_categories = llm_categorization.classify_transactions_batch(txn_dicts)
        for txn in other_txns:
            cat = new_categories.get(str(txn.id))
            if cat and cat != "Other":
                txn.category = cat

    # Update cursor
    item.cursor = sync_result["next_cursor"]
    db.commit()

    return schemas.SyncResponse(
        accounts_updated=accounts_updated,
        transactions_added=added_count,
        transactions_modified=modified_count,
        transactions_removed=removed_count,
    )


@router.post("/create-link-token", response_model=schemas.LinkTokenResponse)
def create_link_token():
    try:
        token = plaid_service.create_link_token()
        return schemas.LinkTokenResponse(link_token=token)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to create link token: {exc}")


@router.post("/exchange-token")
def exchange_token(body: schemas.ExchangeTokenRequest, db: Session = Depends(get_db)):
    try:
        result = plaid_service.exchange_public_token(body.public_token)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Token exchange failed: {exc}")

    # Check if this item already exists
    existing = (
        db.query(models.PlaidItem)
        .filter(models.PlaidItem.item_id == result["item_id"])
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="Institution already connected.")

    item = models.PlaidItem(
        institution_id=body.institution_id,
        institution_name=body.institution_name,
        access_token=result["access_token"],
        item_id=result["item_id"],
    )
    db.add(item)
    db.flush()

    # Immediately sync accounts and transactions
    sync_result = _sync_item(db, item)

    return {
        "item_id": item.id,
        "institution_name": item.institution_name,
        "sync": sync_result,
    }


@router.post("/sync/{item_id}", response_model=schemas.SyncResponse)
def sync_item(item_id: int, db: Session = Depends(get_db)):
    item = db.query(models.PlaidItem).filter(models.PlaidItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="PlaidItem not found.")
    return _sync_item(db, item)


@router.post("/sync-all")
def sync_all(db: Session = Depends(get_db)):
    items = db.query(models.PlaidItem).all()
    results = []
    for item in items:
        try:
            r = _sync_item(db, item)
            results.append({"item_id": item.id, "institution": item.institution_name, "result": r})
        except HTTPException as exc:
            results.append({"item_id": item.id, "institution": item.institution_name, "error": exc.detail})
    return {"synced": len(results), "results": results}


@router.delete("/item/{item_id}")
def delete_item(item_id: int, db: Session = Depends(get_db)):
    item = db.query(models.PlaidItem).filter(models.PlaidItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="PlaidItem not found.")

    try:
        plaid_service.remove_item(item.access_token)
    except Exception:
        pass  # Proceed even if Plaid removal fails

    db.delete(item)
    db.commit()
    return {"detail": "Institution disconnected."}
