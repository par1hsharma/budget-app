"""
Transactions router: list, filter, update, monthly summary.
"""

from datetime import date, datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import extract, func
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db

router = APIRouter(prefix="/api/transactions", tags=["transactions"])


def _txn_with_account(txn: models.Transaction, db: Session) -> dict:
    acct = db.query(models.Account).filter(models.Account.id == txn.account_id).first()
    item = None
    if acct:
        item = db.query(models.PlaidItem).filter(models.PlaidItem.id == acct.plaid_item_id).first()
    return {
        "id": txn.id,
        "plaid_transaction_id": txn.plaid_transaction_id,
        "account_id": txn.account_id,
        "amount": txn.amount,
        "date": txn.date,
        "name": txn.name,
        "merchant_name": txn.merchant_name,
        "category": txn.category,
        "plaid_category": txn.plaid_category,
        "is_pending": txn.is_pending,
        "note": txn.note,
        "is_salary": txn.is_salary,
        "is_transfer": txn.is_transfer,
        "is_manual_category": txn.is_manual_category,
        "created_at": txn.created_at,
        "account_name": acct.display_name or acct.name if acct else "Unknown",
        "institution_name": item.institution_name if item else "",
    }


@router.get("", response_model=List[dict])
def list_transactions(
    account_id: Optional[int] = Query(None),
    category: Optional[str] = Query(None),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    search: Optional[str] = Query(None),
    include_transfers: bool = Query(False),
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    query = db.query(models.Transaction)

    if not include_transfers:
        query = query.filter(models.Transaction.is_transfer == False)
    if account_id is not None:
        query = query.filter(models.Transaction.account_id == account_id)
    if category:
        query = query.filter(models.Transaction.category == category)
    if start_date:
        query = query.filter(models.Transaction.date >= start_date)
    if end_date:
        query = query.filter(models.Transaction.date <= end_date)
    if search:
        search_term = f"%{search}%"
        query = query.filter(
            models.Transaction.name.ilike(search_term)
            | models.Transaction.merchant_name.ilike(search_term)
        )

    total = query.count()
    txns = query.order_by(models.Transaction.date.desc()).offset(offset).limit(limit).all()

    results = [_txn_with_account(t, db) for t in txns]
    return results


@router.patch("/{transaction_id}", response_model=dict)
def update_transaction(
    transaction_id: int,
    body: schemas.TransactionUpdate,
    db: Session = Depends(get_db),
):
    txn = db.query(models.Transaction).filter(models.Transaction.id == transaction_id).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found.")

    if body.category is not None:
        txn.category = body.category
        txn.is_manual_category = True
    if body.note is not None:
        txn.note = body.note
    if body.is_salary is not None:
        txn.is_salary = body.is_salary
        if body.is_salary:
            txn.category = "Income / Salary"
            txn.is_manual_category = True

    db.commit()
    db.refresh(txn)
    return _txn_with_account(txn, db)


@router.get("/summary", response_model=List[schemas.MonthlySummary])
def transactions_summary(db: Session = Depends(get_db)):
    """
    Returns monthly spending by category for the current month and last 3 months.
    """
    from datetime import date as date_cls
    today = date_cls.today()

    summaries = []
    for months_back in range(4):
        year = today.year
        month = today.month - months_back
        if month <= 0:
            month += 12
            year -= 1

        txns = (
            db.query(models.Transaction)
            .filter(
                extract("year", models.Transaction.date) == year,
                extract("month", models.Transaction.date) == month,
                models.Transaction.is_pending == False,
                models.Transaction.is_transfer == False,
            )
            .all()
        )

        category_map: dict = {}
        total_income = 0.0
        total_expenses = 0.0

        for txn in txns:
            cat = txn.category
            if cat not in category_map:
                category_map[cat] = {"category": cat, "total": 0.0, "count": 0}
            category_map[cat]["total"] += txn.amount
            category_map[cat]["count"] += 1

            if txn.amount < 0:
                total_income += abs(txn.amount)
            else:
                total_expenses += txn.amount

        categories = [
            schemas.CategorySpend(**v) for v in category_map.values()
        ]

        summaries.append(
            schemas.MonthlySummary(
                year=year,
                month=month,
                categories=categories,
                total_income=round(total_income, 2),
                total_expenses=round(total_expenses, 2),
            )
        )

    return summaries


@router.get("/month-summary")
def month_summary(
    year: int = Query(...),
    month: int = Query(..., ge=1, le=12),
    db: Session = Depends(get_db),
):
    """Spending by category for a specific year/month."""
    txns = (
        db.query(models.Transaction)
        .filter(
            extract("year", models.Transaction.date) == year,
            extract("month", models.Transaction.date) == month,
            models.Transaction.is_pending == False,  # noqa: E712
            models.Transaction.is_transfer == False,  # noqa: E712
        )
        .all()
    )

    category_map: dict = {}
    total_income = 0.0
    total_expenses = 0.0

    for txn in txns:
        cat = txn.category
        if cat not in category_map:
            category_map[cat] = {"category": cat, "total": 0.0, "count": 0}
        category_map[cat]["total"] += txn.amount
        category_map[cat]["count"] += 1
        if txn.amount < 0:
            total_income += abs(txn.amount)
        else:
            total_expenses += txn.amount

    categories = sorted(category_map.values(), key=lambda x: x["total"], reverse=True)
    return {
        "year": year,
        "month": month,
        "categories": categories,
        "total_income": round(total_income, 2),
        "total_expenses": round(total_expenses, 2),
    }


@router.post("/reclassify")
def reclassify_other(
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None, ge=1, le=12),
    db: Session = Depends(get_db),
):
    """Run LLM categorization on non-manual 'Other' transactions, optionally for a specific month."""
    from services import llm_categorization

    query = db.query(models.Transaction).filter(
        models.Transaction.category == "Other",
        models.Transaction.is_manual_category == False,  # noqa: E712
    )
    if year is not None:
        query = query.filter(extract("year", models.Transaction.date) == year)
    if month is not None:
        query = query.filter(extract("month", models.Transaction.date) == month)

    other_txns = query.all()

    if not other_txns:
        return {"reclassified": 0, "total_other": 0}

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

    try:
        new_categories = llm_categorization.classify_transactions_batch(txn_dicts)
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc))

    count = 0
    for txn in other_txns:
        cat = new_categories.get(str(txn.id))
        if cat and cat != "Other":
            txn.category = cat
            count += 1

    db.commit()
    return {"reclassified": count, "total_other": len(other_txns)}


@router.get("/monthly", response_model=schemas.MonthlyTransactionsResponse)
def monthly_transactions(
    year: int = Query(...),
    month: int = Query(..., ge=1, le=12),
    db: Session = Depends(get_db),
):
    txns = (
        db.query(models.Transaction)
        .filter(
            extract("year", models.Transaction.date) == year,
            extract("month", models.Transaction.date) == month,
            models.Transaction.is_pending == False,
            models.Transaction.is_transfer == False,
        )
        .order_by(models.Transaction.date.desc())
        .all()
    )

    total_income = 0.0
    total_expenses = 0.0
    results = []

    for txn in txns:
        if txn.amount < 0:
            total_income += abs(txn.amount)
        else:
            total_expenses += txn.amount
        results.append(_txn_with_account(txn, db))

    return schemas.MonthlyTransactionsResponse(
        year=year,
        month=month,
        transactions=results,
        total_income=round(total_income, 2),
        total_expenses=round(total_expenses, 2),
        net=round(total_income - total_expenses, 2),
    )
