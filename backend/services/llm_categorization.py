"""
LLM-based transaction categorization fallback.
Only called for transactions that the rule-based system could not classify
(i.e. landed as "Other"). Uses Claude Haiku for speed and low cost.
"""

import json
import logging
import os
import re

logger = logging.getLogger(__name__)

VALID_CATEGORIES = [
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

SYSTEM_PROMPT = (
    "You are a financial transaction categorizer. "
    "Classify each transaction into exactly one of these categories:\n"
    + "\n".join(f"- {c}" for c in VALID_CATEGORIES)
    + "\n\nRespond with ONLY a raw JSON object (no markdown, no code fences, no explanation) "
    "mapping each transaction ID (string key) to a category name (string value). "
    'Example: {"1": "Food & Dining", "2": "Transportation"}'
)


def _strip_markdown(text: str) -> str:
    """Remove markdown code fences if Claude wraps the JSON in them."""
    text = text.strip()
    # Remove ```json ... ``` or ``` ... ```
    text = re.sub(r"^```(?:json)?\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    return text.strip()


def _classify_batch(client, transactions: list[dict]) -> dict[str, str]:
    """Send one batch of ≤50 transactions to Claude and return id→category map."""
    items = [
        {
            "id": str(t["id"]),
            "name": t.get("name", ""),
            "merchant": t.get("merchant_name") or "",
            "amount": t.get("amount", 0),
            "plaid_category": t.get("plaid_category") or "",
        }
        for t in transactions
    ]
    user_content = json.dumps(items, ensure_ascii=False)

    response = client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=1024,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": user_content}],
    )
    text = next((b.text for b in response.content if b.type == "text"), "{}")
    text = _strip_markdown(text)

    result = json.loads(text)
    return {
        k: v if v in VALID_CATEGORIES else "Other"
        for k, v in result.items()
        if isinstance(k, str) and isinstance(v, str)
    }


def classify_transactions_batch(transactions: list[dict]) -> dict[str, str]:
    """
    Classify a list of transaction dicts using Claude Haiku.

    Each dict must have at least: id, name, merchant_name, amount, plaid_category.
    Returns a mapping of transaction id (str) → category (str).
    Raises RuntimeError if the API key is missing or if the call fails.
    """
    if not transactions:
        return {}

    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        raise RuntimeError("ANTHROPIC_API_KEY is not set in environment")

    try:
        import anthropic
    except ImportError:
        raise RuntimeError("anthropic package is not installed")

    client = anthropic.Anthropic(api_key=api_key)
    results: dict[str, str] = {}

    for i in range(0, len(transactions), 50):
        batch = transactions[i : i + 50]
        try:
            results.update(_classify_batch(client, batch))
        except Exception as exc:
            logger.error("LLM batch %d failed: %s", i // 50, exc)
            raise RuntimeError(f"LLM classification failed: {exc}") from exc

    logger.info(
        "LLM categorization: classified %d/%d transactions",
        len(results),
        len(transactions),
    )
    return results
