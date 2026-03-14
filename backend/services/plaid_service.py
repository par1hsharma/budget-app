"""
Plaid service: wraps plaid-python SDK calls.
"""

import os
import json
from typing import Optional
from datetime import datetime, date

import plaid
from plaid.api import plaid_api
from plaid.model.link_token_create_request import LinkTokenCreateRequest
from plaid.model.link_token_create_request_user import LinkTokenCreateRequestUser
from plaid.model.item_public_token_exchange_request import ItemPublicTokenExchangeRequest
from plaid.model.products import Products
from plaid.model.country_code import CountryCode
from plaid.model.transactions_sync_request import TransactionsSyncRequest
from plaid.model.accounts_get_request import AccountsGetRequest
from plaid.model.investments_holdings_get_request import InvestmentsHoldingsGetRequest
from plaid.model.item_remove_request import ItemRemoveRequest
from dotenv import load_dotenv

load_dotenv()

PLAID_CLIENT_ID = os.getenv("PLAID_CLIENT_ID", "")
PLAID_SECRET = os.getenv("PLAID_SECRET", "")
PLAID_ENV = os.getenv("PLAID_ENV", "sandbox").lower()

_ENV_MAP = {
    "sandbox": plaid.Environment.Sandbox,
    "development": plaid.Environment.Development,
    "production": plaid.Environment.Production,
}


def get_plaid_client() -> plaid_api.PlaidApi:
    env = _ENV_MAP.get(PLAID_ENV, plaid.Environment.Sandbox)
    configuration = plaid.Configuration(
        host=env,
        api_key={
            "clientId": PLAID_CLIENT_ID,
            "secret": PLAID_SECRET,
        },
    )
    api_client = plaid.ApiClient(configuration)
    return plaid_api.PlaidApi(api_client)


def create_link_token() -> str:
    """Create a Plaid Link token for the frontend widget."""
    client = get_plaid_client()

    request = LinkTokenCreateRequest(
        products=[Products("transactions")],
        optional_products=[Products("investments")],
        client_name="Budget App",
        country_codes=[CountryCode("US")],
        language="en",
        user=LinkTokenCreateRequestUser(client_user_id="single-user"),
    )

    response = client.link_token_create(request)
    return response.to_dict()["link_token"]


def exchange_public_token(public_token: str) -> dict:
    """Exchange a public token for an access token. Returns {access_token, item_id}."""
    client = get_plaid_client()
    request = ItemPublicTokenExchangeRequest(public_token=public_token)
    response = client.item_public_token_exchange(request)
    data = response.to_dict()
    return {
        "access_token": data["access_token"],
        "item_id": data["item_id"],
    }


def get_accounts(access_token: str) -> list:
    """Fetch all accounts for a given access token. Returns plain dicts."""
    client = get_plaid_client()
    request = AccountsGetRequest(access_token=access_token)
    response = client.accounts_get(request)
    return response.to_dict()["accounts"]


def sync_transactions(access_token: str, cursor: Optional[str] = None) -> dict:
    """
    Use Plaid's /transactions/sync endpoint.
    Returns {added, modified, removed, next_cursor}.
    """
    client = get_plaid_client()

    all_added = []
    all_modified = []
    all_removed = []
    next_cursor = cursor

    while True:
        kwargs = {"access_token": access_token}
        if next_cursor:
            kwargs["cursor"] = next_cursor

        request = TransactionsSyncRequest(**kwargs)
        response = client.transactions_sync(request)
        data = response.to_dict()

        all_added.extend(data["added"])
        all_modified.extend(data["modified"])
        all_removed.extend(data["removed"])
        next_cursor = data["next_cursor"]

        if not data["has_more"]:
            break

    return {
        "added": all_added,
        "modified": all_modified,
        "removed": all_removed,
        "next_cursor": next_cursor,
    }


def get_investment_holdings(access_token: str) -> dict:
    """
    Fetch investment holdings (for Schwab/Fidelity etc.)
    Returns {accounts, holdings, securities} as plain dicts.
    """
    client = get_plaid_client()
    request = InvestmentsHoldingsGetRequest(access_token=access_token)
    response = client.investments_holdings_get(request)
    data = response.to_dict()
    return {
        "accounts": data["accounts"],
        "holdings": data["holdings"],
        "securities": data["securities"],
    }


def remove_item(access_token: str) -> None:
    """Remove a Plaid Item (disconnect institution)."""
    client = get_plaid_client()
    request = ItemRemoveRequest(access_token=access_token)
    client.item_remove(request)


def plaid_amount_to_display(amount: float) -> float:
    """
    Plaid: positive amount = money leaving account (expense/debit).
           negative amount = money entering (income/credit).
    We store as-is; positive = expense, negative = income.
    """
    return amount


def format_plaid_category(category_list) -> Optional[str]:
    """Convert Plaid's category list (e.g. ['Food and Drink', 'Restaurants']) to a string."""
    if not category_list:
        return None
    if isinstance(category_list, list):
        return ", ".join(category_list)
    return str(category_list)
