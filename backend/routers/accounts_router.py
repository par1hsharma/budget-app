"""
Accounts router: list, detail, update, summary.
"""

from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db

router = APIRouter(prefix="/api/accounts", tags=["accounts"])


def _account_to_out(account: models.Account, db: Session) -> dict:
    item = db.query(models.PlaidItem).filter(models.PlaidItem.id == account.plaid_item_id).first()
    return {
        "id": account.id,
        "plaid_item_id": account.plaid_item_id,
        "plaid_account_id": account.plaid_account_id,
        "name": account.name,
        "official_name": account.official_name,
        "type": account.type,
        "subtype": account.subtype,
        "mask": account.mask,
        "current_balance": account.current_balance,
        "available_balance": account.available_balance,
        "iso_currency_code": account.iso_currency_code,
        "is_hidden": account.is_hidden,
        "display_name": account.display_name,
        "created_at": account.created_at,
        "updated_at": account.updated_at,
        "institution_name": item.institution_name if item else "",
        "institution_id": item.institution_id if item else "",
    }


@router.get("/summary", response_model=schemas.AccountsSummary)
def accounts_summary(db: Session = Depends(get_db)):
    accounts = db.query(models.Account).filter(models.Account.is_hidden == False).all()

    total_assets = 0.0
    total_liabilities = 0.0

    for acct in accounts:
        balance = acct.current_balance or 0.0
        if acct.type in ("depository", "investment"):
            total_assets += balance
        elif acct.type in ("credit", "loan"):
            # Credit balances in Plaid are positive = amount owed
            total_liabilities += abs(balance)

    net_worth = total_assets - total_liabilities
    return schemas.AccountsSummary(
        total_assets=round(total_assets, 2),
        total_liabilities=round(total_liabilities, 2),
        net_worth=round(net_worth, 2),
    )


@router.get("", response_model=List[dict])
def list_accounts(include_hidden: bool = False, db: Session = Depends(get_db)):
    query = db.query(models.Account)
    if not include_hidden:
        query = query.filter(models.Account.is_hidden == False)

    accounts = query.all()
    return [_account_to_out(a, db) for a in accounts]


@router.get("/{account_id}", response_model=dict)
def get_account(account_id: int, db: Session = Depends(get_db)):
    account = db.query(models.Account).filter(models.Account.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found.")
    return _account_to_out(account, db)


@router.patch("/{account_id}", response_model=dict)
def update_account(account_id: int, body: schemas.AccountUpdate, db: Session = Depends(get_db)):
    account = db.query(models.Account).filter(models.Account.id == account_id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found.")

    if body.display_name is not None:
        account.display_name = body.display_name
    if body.is_hidden is not None:
        account.is_hidden = body.is_hidden

    db.commit()
    db.refresh(account)
    return _account_to_out(account, db)
