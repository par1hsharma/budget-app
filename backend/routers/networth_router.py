"""
Net Worth router: current snapshot, history, take snapshot.
"""

from datetime import date
from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db

router = APIRouter(prefix="/api/networth", tags=["networth"])


def _compute_net_worth(db: Session) -> dict:
    """Compute current net worth from live account balances."""
    accounts = db.query(models.Account).filter(models.Account.is_hidden == False).all()

    total_assets = 0.0
    total_liabilities = 0.0
    breakdown = []

    for acct in accounts:
        balance = acct.current_balance or 0.0
        item = db.query(models.PlaidItem).filter(models.PlaidItem.id == acct.plaid_item_id).first()

        if acct.type in ("depository", "investment"):
            total_assets += balance
            category = "asset"
        elif acct.type in ("credit", "loan"):
            total_liabilities += abs(balance)
            category = "liability"
        else:
            category = "other"

        breakdown.append({
            "account_id": acct.id,
            "account_name": acct.display_name or acct.name,
            "institution_name": item.institution_name if item else "",
            "type": acct.type,
            "subtype": acct.subtype,
            "balance": round(balance, 2),
            "category": category,
        })

    net_worth = total_assets - total_liabilities
    return {
        "total_assets": round(total_assets, 2),
        "total_liabilities": round(total_liabilities, 2),
        "net_worth": round(net_worth, 2),
        "breakdown": breakdown,
    }


@router.get("", response_model=schemas.NetWorthCurrent)
def get_current_networth(db: Session = Depends(get_db)):
    data = _compute_net_worth(db)
    return schemas.NetWorthCurrent(**data)


@router.get("/history", response_model=List[schemas.NetWorthSnapshotOut])
def get_networth_history(db: Session = Depends(get_db)):
    snapshots = (
        db.query(models.NetWorthSnapshot)
        .order_by(models.NetWorthSnapshot.snapshot_date.asc())
        .all()
    )
    return snapshots


@router.post("/snapshot", response_model=schemas.NetWorthSnapshotOut, status_code=201)
def take_snapshot(db: Session = Depends(get_db)):
    today = date.today()
    data = _compute_net_worth(db)

    # Check if a snapshot already exists for today – update it
    existing = (
        db.query(models.NetWorthSnapshot)
        .filter(models.NetWorthSnapshot.snapshot_date == today)
        .first()
    )

    if existing:
        existing.total_assets = data["total_assets"]
        existing.total_liabilities = data["total_liabilities"]
        existing.net_worth = data["net_worth"]
        existing.breakdown = data["breakdown"]
        db.commit()
        db.refresh(existing)
        return existing

    snapshot = models.NetWorthSnapshot(
        snapshot_date=today,
        total_assets=data["total_assets"],
        total_liabilities=data["total_liabilities"],
        net_worth=data["net_worth"],
        breakdown=data["breakdown"],
    )
    db.add(snapshot)
    db.commit()
    db.refresh(snapshot)
    return snapshot
