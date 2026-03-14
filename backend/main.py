"""
Budget App — FastAPI backend entry point.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from database import engine, Base
import models  # noqa: F401 – ensures all models are registered
from routers import (
    plaid_router,
    accounts_router,
    transactions_router,
    budgets_router,
    networth_router,
)

# Create all tables on startup
Base.metadata.create_all(bind=engine)

# Run lightweight column migrations for any new columns added after initial create
_MIGRATIONS = [
    "ALTER TABLE transactions ADD COLUMN is_transfer BOOLEAN DEFAULT 0",
]
with engine.connect() as _conn:
    for _sql in _MIGRATIONS:
        try:
            _conn.execute(text(_sql))
            _conn.commit()
        except Exception:
            pass  # Column already exists

# Re-run categorization + transfer detection on all non-manual transactions
with engine.connect() as _conn:
    from sqlalchemy.orm import Session
    from services.categorization import is_transfer_transaction, categorize_transaction, is_salary

    with Session(engine) as _session:
        _acct_map = {a.id: a for a in _session.query(models.Account).all()}
        _txns = _session.query(models.Transaction).all()
        for _t in _txns:
            _acct = _acct_map.get(_t.account_id)
            _acct_type = _acct.type if _acct else "depository"
            _t.is_transfer = is_transfer_transaction(_t.name or "", _t.plaid_category, _acct_type)
            if not _t.is_manual_category:
                _t.category = categorize_transaction(
                    name=_t.name or "",
                    plaid_category=_t.plaid_category,
                    amount=_t.amount,
                    merchant_name=_t.merchant_name,
                )
                _t.is_salary = is_salary(_t.amount, _t.name or "", _t.plaid_category)
        _session.commit()

app = FastAPI(
    title="Budget App API",
    description="Personal budget and net worth tracker backed by Plaid",
    version="1.0.0",
)

# ── CORS ─────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost", "http://localhost:80"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(plaid_router.router)
app.include_router(accounts_router.router)
app.include_router(transactions_router.router)
app.include_router(budgets_router.router)
app.include_router(networth_router.router)


@app.get("/")
def health():
    return {"status": "ok", "app": "Budget App"}
