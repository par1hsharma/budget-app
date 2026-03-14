# Budget App

A personal finance dashboard that connects to your bank accounts via Plaid, tracks transactions, monitors budgets, and charts your net worth over time.

## What It Does

- **Accounts**: Connect checking, savings, credit card, investment, and loan accounts via Plaid. See live balances grouped by institution.
- **Transactions**: Browse and search all transactions. Auto-categorized into 16 categories (salary detection included). Edit categories and add notes.
- **Budget**: Create monthly budget buckets per category. Track spending vs limits with color-coded progress bars.
- **Net Worth**: View current net worth, assets vs liabilities breakdown, and a historical line chart. Take snapshots after each sync.
- **Dashboard**: At-a-glance view of net worth, monthly income/spending, budget overview, and recent transactions.

## Prerequisites

- Python 3.11+
- [Poetry](https://python-poetry.org/docs/#installation) (`curl -sSL https://install.python-poetry.org | python3 -`)
- Node.js 18+
- A free [Plaid developer account](https://dashboard.plaid.com/signup) (Sandbox is free and needs no real bank credentials)

## Setup

### 1. Get Plaid API Keys

1. Sign up at https://dashboard.plaid.com/signup
2. From the Dashboard, copy your **Client ID** and **Sandbox Secret**

### 2. Backend Setup

```bash
cd /Users/parthsharma/repos/budget-app/backend

# Install dependencies with Poetry (creates virtualenv automatically)
poetry install

# Create your .env file
cp .env.example .env
```

Edit `.env` and fill in your Plaid credentials:

```
PLAID_CLIENT_ID=your_client_id_here
PLAID_SECRET=your_sandbox_secret_here
PLAID_ENV=sandbox
DATABASE_URL=sqlite:///./budget.db
```

### 3. Frontend Setup

```bash
cd /Users/parthsharma/repos/budget-app/frontend

npm install
```

## Running the App

### Start the backend (in one terminal)

```bash
cd /Users/parthsharma/repos/budget-app/backend
poetry run uvicorn main:app --reload --port 8000
```

The API will be available at http://localhost:8000. Interactive docs at http://localhost:8000/docs.

### Start the frontend (in another terminal)

```bash
cd /Users/parthsharma/repos/budget-app/frontend
npm run dev
```

Open http://localhost:5173 in your browser.

## Connecting Accounts (Sandbox)

In Plaid Sandbox you connect to fake test institutions — no real bank credentials needed.

1. Click **"Connect Account"** on the Accounts page
2. The Plaid Link modal opens. Search for or select **"Chase"** or **"Wells Fargo"**
3. Use these test credentials:
   - Username: `user_good`
   - Password: `pass_good`
4. Complete the flow. The app will immediately import accounts and transactions.
5. Click **"Sync All"** on the Dashboard to refresh data anytime.

Good sandbox institution IDs for testing:
- Chase: `ins_109508`
- Wells Fargo: `ins_3`
- Plaid also provides a "First Platypus Bank" option in the Sandbox search

## Architecture

```
backend/
  main.py              FastAPI app, CORS, router registration, DB init
  database.py          SQLAlchemy engine + session
  models.py            SQLAlchemy ORM models
  schemas.py           Pydantic request/response schemas
  services/
    plaid_service.py   Plaid SDK wrapper (link token, exchange, sync, investments)
    categorization.py  Auto-categorization logic + salary detection
  routers/
    plaid_router.py    /api/plaid/* endpoints
    accounts_router.py /api/accounts/* endpoints
    transactions_router.py  /api/transactions/* endpoints
    budgets_router.py  /api/budgets/* endpoints
    networth_router.py /api/networth/* endpoints

frontend/src/
  App.jsx              React Router layout
  api.js               Axios instance + all API call functions
  pages/
    Dashboard.jsx      Overview: net worth, budgets, recent transactions
    Accounts.jsx       Connected accounts by institution
    Transactions.jsx   Transaction table with filters + inline edit
    Budget.jsx         Budget bucket grid + month selector
    NetWorth.jsx       Net worth charts + account breakdown
  components/
    Sidebar.jsx        Navigation sidebar with live net worth
    PlaidLinkButton.jsx  Plaid Link integration button
    AccountCard.jsx    Institution card with account rows
    TransactionRow.jsx Transaction table row with inline category edit
    BudgetBucket.jsx   Budget card with progress bar
    NetWorthChart.jsx  Recharts line chart for net worth history
```

## Notes

- The SQLite database (`budget.db`) is created automatically on first run.
- Access tokens from Plaid are stored in plaintext in the database. For production use, encrypt them (e.g., with Fernet from `cryptography`).
- The app does not auto-sync on startup — click "Sync All" manually.
- Plaid amount convention: positive = expense (money leaving), negative = income (money entering). The app handles this correctly in all displays.
