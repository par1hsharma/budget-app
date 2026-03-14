"""
Categorization service: maps Plaid categories and transaction names
to our custom category taxonomy, and auto-detects salary transactions.
"""

from typing import Optional, List

# ─── Category constants ──────────────────────────────────────────────────────

CATEGORIES = [
    "Income / Salary",
    "Income / Other",
    "Housing",
    "Utilities",
    "Groceries",
    "Restaurants",
    "Food & Dining",
    "Transportation",
    "Shopping",
    "Entertainment",
    "Health & Fitness",
    "Travel",
    "Personal Care",
    "Pets",
    "Education",
    "Investments",
    "Transfers",
    "Fees & Charges",
    "Credit Card Payment",
    "Other",
]

# ─── Salary / income detection ───────────────────────────────────────────────

SALARY_NAME_KEYWORDS = [
    "payroll",
    "direct dep",
    "salary",
    "wages",
    "employer",
    "adp",
    "paychex",
    "gusto",
    "paylocity",
    "bamboohr",
]

SALARY_PLAID_CATEGORIES = ["payroll", "PAYROLL"]

LARGE_DEPOSIT_THRESHOLD = 1000.0  # negative amount (credit) larger than this is flagged


def is_salary(
    amount: float,
    name: str,
    plaid_category: Optional[str] = None,
) -> bool:
    """
    Return True if this transaction should be marked as a salary/payroll deposit.

    Plaid convention: negative amount = money entering the account (income/deposit).
    """
    name_lower = name.lower()

    # Check plaid_category string (may be a comma-separated list or JSON-ish string)
    if plaid_category:
        plaid_cat_lower = plaid_category.lower()
        for kw in SALARY_PLAID_CATEGORIES:
            if kw.lower() in plaid_cat_lower:
                return True

    # Check name keywords
    for kw in SALARY_NAME_KEYWORDS:
        if kw in name_lower:
            return True

    # Large recurring deposit heuristic
    if amount < -LARGE_DEPOSIT_THRESHOLD:
        return True

    return False


# ─── Plaid → custom category mapping ─────────────────────────────────────────

# Plaid's detailed_category / primary category strings to our taxonomy.
# Keys are lowercase substrings we look for in the Plaid category string.
PLAID_CATEGORY_MAP = {
    # Income
    "payroll": "Income / Salary",
    "income": "Income / Other",
    # Housing
    "rent": "Housing",
    "mortgage": "Housing",
    "home improvement": "Housing",
    # Utilities (split out from Housing)
    "utilities": "Utilities",
    "electric": "Utilities",
    "gas utility": "Utilities",
    "water": "Utilities",
    "internet": "Utilities",
    "cable": "Utilities",
    "telephone": "Utilities",
    "wireless": "Utilities",
    # Groceries (split out from Food & Dining)
    "groceries": "Groceries",
    "supermarket": "Groceries",
    "food and beverage store": "Groceries",
    # Restaurants (split out from Food & Dining)
    "restaurants": "Restaurants",
    "fast food": "Restaurants",
    "coffee": "Restaurants",
    "food delivery": "Restaurants",
    "bakeries": "Restaurants",
    # Food & Dining catch-all
    "food and drink": "Food & Dining",
    # Transportation
    "transportation": "Transportation",
    "travel": "Travel",
    "airlines": "Travel",
    "hotels": "Travel",
    "car service": "Transportation",
    "taxi": "Transportation",
    "uber": "Transportation",
    "lyft": "Transportation",
    "parking": "Transportation",
    "gas station": "Transportation",
    "auto": "Transportation",
    # Shopping
    "shops": "Shopping",
    "shopping": "Shopping",
    "clothing": "Shopping",
    "electronics": "Shopping",
    "sporting goods": "Shopping",
    "department stores": "Shopping",
    "online marketplaces": "Shopping",
    # Entertainment
    "recreation": "Entertainment",
    "entertainment": "Entertainment",
    "arts": "Entertainment",
    "music": "Entertainment",
    "movies": "Entertainment",
    "streaming": "Entertainment",
    "games": "Entertainment",
    "sports": "Entertainment",
    # Health
    "medical": "Health & Fitness",
    "healthcare": "Health & Fitness",
    "pharmacy": "Health & Fitness",
    "gym": "Health & Fitness",
    "fitness": "Health & Fitness",
    "dental": "Health & Fitness",
    "vision": "Health & Fitness",
    # Pets
    "pet supply": "Pets",
    "pet store": "Pets",
    "veterinary": "Pets",
    "animal hospital": "Pets",
    "pet grooming": "Pets",
    # Personal Care
    "personal care": "Personal Care",
    "hair": "Personal Care",
    "spa": "Personal Care",
    "salon": "Personal Care",
    # Education
    "education": "Education",
    "tuition": "Education",
    "student loan": "Education",
    "books": "Education",
    # Investments
    "investment": "Investments",
    "brokerage": "Investments",
    "retirement": "Investments",
    # Transfers
    "transfer": "Transfers",
    "account transfer": "Transfers",
    "wire transfer": "Transfers",
    # Fees
    "fee": "Fees & Charges",
    "service charge": "Fees & Charges",
    "bank fee": "Fees & Charges",
    "interest charged": "Fees & Charges",
    # Credit card payments
    "credit card": "Credit Card Payment",
    "payment": "Credit Card Payment",
}

# Merchant name substring → category overrides
MERCHANT_OVERRIDES = {
    "amazon": "Shopping",
    # Groceries merchants
    "whole foods": "Groceries",
    "trader joe": "Groceries",
    "kroger": "Groceries",
    "safeway": "Groceries",
    "aldi": "Groceries",
    "publix": "Groceries",
    "wegmans": "Groceries",
    "sprouts": "Groceries",
    "h-e-b": "Groceries",
    # Restaurant / delivery merchants
    "uber eats": "Restaurants",
    "doordash": "Restaurants",
    "grubhub": "Restaurants",
    "starbucks": "Restaurants",
    "mcdonald": "Restaurants",
    "chipotle": "Restaurants",
    "chick-fil-a": "Restaurants",
    "dunkin": "Restaurants",
    "panera": "Restaurants",
    "subway": "Restaurants",
    "domino": "Restaurants",
    "pizza hut": "Restaurants",
    # General shopping
    "amazon": "Shopping",
    "walmart": "Shopping",
    "target": "Shopping",
    "costco": "Shopping",
    # Entertainment
    "netflix": "Entertainment",
    "spotify": "Entertainment",
    "hulu": "Entertainment",
    "disney": "Entertainment",
    "apple": "Entertainment",
    "youtube": "Entertainment",
    "hbo": "Entertainment",
    "paramount": "Entertainment",
    # Transportation
    "lyft": "Transportation",
    "uber": "Transportation",
    # Travel
    "delta": "Travel",
    "united airlines": "Travel",
    "american airlines": "Travel",
    "southwest": "Travel",
    "marriott": "Travel",
    "hilton": "Travel",
    "airbnb": "Travel",
    # Pets
    "petsmart": "Pets",
    "petco": "Pets",
    "chewy": "Pets",
    "petsmart": "Pets",
    "pet supplies plus": "Pets",
    "banfield": "Pets",
    "vca ": "Pets",
    # Health
    "cvs": "Health & Fitness",
    "walgreens": "Health & Fitness",
    "planet fitness": "Health & Fitness",
    "equinox": "Health & Fitness",
    # Utilities merchants
    "at&t": "Utilities",
    "verizon": "Utilities",
    "t-mobile": "Utilities",
    "comcast": "Utilities",
    "xfinity": "Utilities",
    "con edison": "Utilities",
    "pg&e": "Utilities",
    # Investments
    "schwab": "Investments",
    "fidelity": "Investments",
    "vanguard": "Investments",
    "robinhood": "Investments",
    "coinbase": "Investments",
}


# ─── Transfer detection ───────────────────────────────────────────────────────

# When a bank account pays a credit card bill, the bank transaction is a
# transfer — NOT a real expense. The expense already appeared on the credit card.
CC_PAYMENT_NAME_PATTERNS = [
    "amex payment", "american express payment",
    "chase payment", "chase autopay",
    "capital one payment", "capitalone payment",
    "apple card payment", "apple card",
    "discover payment",
    "citi payment", "citicard payment",
    "barclays payment",
    "credit card payment", "credit card autopay",
    "autopay",
]

INTERNAL_TRANSFER_PATTERNS = [
    "online transfer to",
    "online transfer from",
    "transfer to savings",
    "transfer to checking",
    "internal transfer",
    "account transfer",
]

TRANSFER_PLAID_KEYWORDS = [
    "transfer",
    "credit_card_payment",
    "loan_payments",
    "account_transfer",
]


def is_transfer_transaction(
    name: str,
    plaid_category: Optional[str] = None,
    account_type: str = "depository",
) -> bool:
    """
    Returns True if this transaction is an internal transfer that should be
    excluded from budget/spending calculations.

    Rules:
    - Credit card account transactions are NEVER transfers — they are real
      charges (Starbucks $5 on Amex = real Food expense, not a transfer).
    - Depository (checking/savings) transactions that are credit card bill
      payments or account-to-account moves ARE transfers.
    """
    name_lower = name.lower()

    # Credit card accounts: purchases (positive amount) are real expenses.
    # BUT payments received (negative amount, e.g. "PAYMENT THANK YOU") are
    # transfers — the card is recording the bill payment from checking.
    if account_type == "credit":
        if plaid_category:
            plaid_lower = plaid_category.lower()
            for kw in TRANSFER_PLAID_KEYWORDS:
                if kw in plaid_lower:
                    return True
        for pattern in CC_PAYMENT_NAME_PATTERNS:
            if pattern in name_lower:
                return True
        # Generic payment keywords on credit card = it's recording a bill payment
        if any(kw in name_lower for kw in ("payment", "autopay", "thank you")):
            return True
        return False

    # Plaid's category already flags these clearly
    if plaid_category:
        plaid_lower = plaid_category.lower()
        for kw in TRANSFER_PLAID_KEYWORDS:
            if kw in plaid_lower:
                return True

    # CC payment patterns in transaction name
    for pattern in CC_PAYMENT_NAME_PATTERNS:
        if pattern in name_lower:
            return True

    # Internal bank transfer patterns
    for pattern in INTERNAL_TRANSFER_PATTERNS:
        if pattern in name_lower:
            return True

    return False


def categorize_transaction(
    name: str,
    plaid_category: Optional[str] = None,
    amount: float = 0.0,
    merchant_name: Optional[str] = None,
) -> str:
    """
    Determine our custom category for a transaction.
    Priority: salary detection > merchant override > plaid category > name heuristic > Other
    """
    # 1. Salary / income first
    if is_salary(amount, name, plaid_category):
        return "Income / Salary"

    name_lower = name.lower()
    merchant_lower = (merchant_name or "").lower()

    # 2. Merchant name overrides
    for keyword, category in MERCHANT_OVERRIDES.items():
        if keyword in merchant_lower or keyword in name_lower:
            return category

    # 3. Plaid category mapping
    if plaid_category:
        plaid_lower = plaid_category.lower()
        for keyword, category in PLAID_CATEGORY_MAP.items():
            if keyword in plaid_lower:
                return category

    # 4. Name-based heuristics
    for keyword, category in PLAID_CATEGORY_MAP.items():
        if keyword in name_lower:
            return category

    # 5. Negative amount — distinguish refunds from actual income
    if amount < 0:
        # If the name looks like a return/refund, keep it in a spend category
        # so it offsets that month's spending rather than inflating income.
        refund_keywords = ("return", "refund", "reversal", "chargeback", "adjustment")
        if any(kw in name_lower for kw in refund_keywords):
            return "Shopping"  # best-effort default; LLM or manual override can refine
        return "Income / Other"

    return "Other"
