"""
Budgets router: CRUD for budget buckets + progress tracking.
"""

from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import extract
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db

router = APIRouter(prefix="/api/budgets", tags=["budgets"])


@router.get("/progress", response_model=List[schemas.BudgetProgress])
def budgets_progress(
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    from datetime import date as date_cls
    today = date_cls.today()
    target_year = year or today.year
    target_month = month or today.month

    buckets = db.query(models.BudgetBucket).all()
    results = []

    for bucket in buckets:
        txns = (
            db.query(models.Transaction)
            .filter(
                models.Transaction.category == bucket.category,
                extract("year", models.Transaction.date) == target_year,
                extract("month", models.Transaction.date) == target_month,
                models.Transaction.is_pending == False,
                models.Transaction.is_transfer == False,
                # Include refunds (negative amounts) so they reduce the spent total
            )
            .all()
        )

        spent = sum(t.amount for t in txns)
        remaining = max(0.0, bucket.monthly_limit - spent)
        pct = (spent / bucket.monthly_limit * 100) if bucket.monthly_limit > 0 else 0.0

        results.append(
            schemas.BudgetProgress(
                bucket=schemas.BudgetBucketOut.model_validate(bucket),
                spent_this_month=round(spent, 2),
                remaining=round(remaining, 2),
                percentage_used=round(min(pct, 100.0), 1),
                transactions_count=len(txns),
            )
        )

    return results


@router.get("", response_model=List[schemas.BudgetBucketOut])
def list_budgets(db: Session = Depends(get_db)):
    return db.query(models.BudgetBucket).all()


@router.post("", response_model=schemas.BudgetBucketOut, status_code=201)
def create_budget(body: schemas.BudgetBucketCreate, db: Session = Depends(get_db)):
    bucket = models.BudgetBucket(
        name=body.name,
        category=body.category,
        monthly_limit=body.monthly_limit,
        color=body.color,
        icon=body.icon,
    )
    db.add(bucket)
    db.commit()
    db.refresh(bucket)
    return bucket


@router.patch("/{bucket_id}", response_model=schemas.BudgetBucketOut)
def update_budget(
    bucket_id: int, body: schemas.BudgetBucketUpdate, db: Session = Depends(get_db)
):
    bucket = db.query(models.BudgetBucket).filter(models.BudgetBucket.id == bucket_id).first()
    if not bucket:
        raise HTTPException(status_code=404, detail="Budget bucket not found.")

    if body.name is not None:
        bucket.name = body.name
    if body.category is not None:
        bucket.category = body.category
    if body.monthly_limit is not None:
        bucket.monthly_limit = body.monthly_limit
    if body.color is not None:
        bucket.color = body.color
    if body.icon is not None:
        bucket.icon = body.icon

    db.commit()
    db.refresh(bucket)
    return bucket


@router.delete("/{bucket_id}", status_code=204)
def delete_budget(bucket_id: int, db: Session = Depends(get_db)):
    bucket = db.query(models.BudgetBucket).filter(models.BudgetBucket.id == bucket_id).first()
    if not bucket:
        raise HTTPException(status_code=404, detail="Budget bucket not found.")
    db.delete(bucket)
    db.commit()
