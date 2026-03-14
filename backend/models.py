from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime,
    ForeignKey, Text, Date, JSON
)
from sqlalchemy.orm import relationship
from database import Base


class PlaidItem(Base):
    __tablename__ = "plaid_items"

    id = Column(Integer, primary_key=True, index=True)
    institution_id = Column(String, nullable=False)
    institution_name = Column(String, nullable=False)
    access_token = Column(String, nullable=False)
    item_id = Column(String, unique=True, nullable=False)
    cursor = Column(String, nullable=True)  # for transactions/sync pagination
    created_at = Column(DateTime, default=datetime.utcnow)

    accounts = relationship("Account", back_populates="plaid_item", cascade="all, delete-orphan")


class Account(Base):
    __tablename__ = "accounts"

    id = Column(Integer, primary_key=True, index=True)
    plaid_item_id = Column(Integer, ForeignKey("plaid_items.id"), nullable=False)
    plaid_account_id = Column(String, unique=True, nullable=False)
    name = Column(String, nullable=False)
    official_name = Column(String, nullable=True)
    type = Column(String, nullable=False)       # depository, credit, investment, loan
    subtype = Column(String, nullable=True)     # checking, savings, credit card, 401k, brokerage
    mask = Column(String, nullable=True)        # last 4 digits
    current_balance = Column(Float, default=0.0)
    available_balance = Column(Float, nullable=True)
    iso_currency_code = Column(String, default="USD")
    is_hidden = Column(Boolean, default=False)
    display_name = Column(String, nullable=True)  # user-set custom name
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    plaid_item = relationship("PlaidItem", back_populates="accounts")
    transactions = relationship("Transaction", back_populates="account", cascade="all, delete-orphan")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    plaid_transaction_id = Column(String, unique=True, nullable=False)
    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    # Positive = debit/expense (money leaving). Negative = credit/income (money entering).
    amount = Column(Float, nullable=False)
    date = Column(Date, nullable=False)
    name = Column(String, nullable=False)          # merchant or description name
    merchant_name = Column(String, nullable=True)
    category = Column(String, nullable=False, default="Other")     # our custom category
    plaid_category = Column(String, nullable=True)                  # original plaid category JSON
    is_pending = Column(Boolean, default=False)
    note = Column(Text, nullable=True)             # user note
    is_salary = Column(Boolean, default=False)
    is_transfer = Column(Boolean, default=False)  # CC payment, savings move, internal transfer
    is_manual_category = Column(Boolean, default=False)  # user overrode category
    created_at = Column(DateTime, default=datetime.utcnow)

    account = relationship("Account", back_populates="transactions")


class BudgetBucket(Base):
    __tablename__ = "budget_buckets"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    category = Column(String, nullable=False)  # matches transaction categories
    monthly_limit = Column(Float, nullable=False)
    color = Column(String, default="#6c63ff")
    icon = Column(String, default="💰")
    created_at = Column(DateTime, default=datetime.utcnow)


class NetWorthSnapshot(Base):
    __tablename__ = "networth_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    snapshot_date = Column(Date, nullable=False)
    total_assets = Column(Float, nullable=False)
    total_liabilities = Column(Float, nullable=False)
    net_worth = Column(Float, nullable=False)
    breakdown = Column(JSON, nullable=True)  # account balances at snapshot time
    created_at = Column(DateTime, default=datetime.utcnow)
