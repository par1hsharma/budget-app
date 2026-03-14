from datetime import datetime, date
from typing import Optional, List, Any, Dict
from pydantic import BaseModel


# ─── PlaidItem ───────────────────────────────────────────────────────────────

class PlaidItemBase(BaseModel):
    institution_id: str
    institution_name: str
    item_id: str


class PlaidItemOut(PlaidItemBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


# ─── Account ─────────────────────────────────────────────────────────────────

class AccountBase(BaseModel):
    name: str
    official_name: Optional[str] = None
    type: str
    subtype: Optional[str] = None
    mask: Optional[str] = None
    current_balance: float = 0.0
    available_balance: Optional[float] = None
    iso_currency_code: str = "USD"
    is_hidden: bool = False
    display_name: Optional[str] = None


class AccountUpdate(BaseModel):
    display_name: Optional[str] = None
    is_hidden: Optional[bool] = None


class AccountOut(AccountBase):
    id: int
    plaid_item_id: int
    plaid_account_id: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class AccountWithInstitution(AccountOut):
    institution_name: str
    institution_id: str


class AccountsSummary(BaseModel):
    total_assets: float
    total_liabilities: float
    net_worth: float


# ─── Transaction ─────────────────────────────────────────────────────────────

class TransactionBase(BaseModel):
    amount: float
    date: date
    name: str
    merchant_name: Optional[str] = None
    category: str = "Other"
    plaid_category: Optional[str] = None
    is_pending: bool = False
    note: Optional[str] = None
    is_salary: bool = False
    is_manual_category: bool = False


class TransactionUpdate(BaseModel):
    category: Optional[str] = None
    note: Optional[str] = None
    is_salary: Optional[bool] = None


class TransactionOut(TransactionBase):
    id: int
    plaid_transaction_id: str
    account_id: int
    created_at: datetime

    class Config:
        from_attributes = True


class TransactionWithAccount(TransactionOut):
    account_name: str
    institution_name: str


class CategorySpend(BaseModel):
    category: str
    total: float
    count: int


class MonthlySummary(BaseModel):
    year: int
    month: int
    categories: List[CategorySpend]
    total_income: float
    total_expenses: float


class MonthlyTransactionsResponse(BaseModel):
    year: int
    month: int
    transactions: List[TransactionWithAccount]
    total_income: float
    total_expenses: float
    net: float


# ─── BudgetBucket ────────────────────────────────────────────────────────────

class BudgetBucketCreate(BaseModel):
    name: str
    category: str
    monthly_limit: float
    color: str = "#6c63ff"
    icon: str = "💰"


class BudgetBucketUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    monthly_limit: Optional[float] = None
    color: Optional[str] = None
    icon: Optional[str] = None


class BudgetBucketOut(BaseModel):
    id: int
    name: str
    category: str
    monthly_limit: float
    color: str
    icon: str
    created_at: datetime

    class Config:
        from_attributes = True


class BudgetProgress(BaseModel):
    bucket: BudgetBucketOut
    spent_this_month: float
    remaining: float
    percentage_used: float
    transactions_count: int


# ─── NetWorth ────────────────────────────────────────────────────────────────

class NetWorthSnapshotOut(BaseModel):
    id: int
    snapshot_date: date
    total_assets: float
    total_liabilities: float
    net_worth: float
    breakdown: Optional[Dict[str, Any]] = None
    created_at: datetime

    class Config:
        from_attributes = True


class NetWorthCurrent(BaseModel):
    total_assets: float
    total_liabilities: float
    net_worth: float
    breakdown: List[Dict[str, Any]]


# ─── Plaid Link ──────────────────────────────────────────────────────────────

class ExchangeTokenRequest(BaseModel):
    public_token: str
    institution_name: str
    institution_id: str


class LinkTokenResponse(BaseModel):
    link_token: str


class SyncResponse(BaseModel):
    accounts_updated: int
    transactions_added: int
    transactions_modified: int
    transactions_removed: int
