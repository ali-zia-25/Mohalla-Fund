"""Python port of src/policies/governance.ts `computeProjectFinancials`.

This MUST stay byte-for-byte equivalent in behaviour to the frontend's own
copy of this function, since both the frontend (computing display figures
from the ledger it fetches) and this backend (deciding when a project
becomes eligible for vendor bidding) must always agree on the numbers.
Integer-only PKR math — never floating point.
"""
import math
from typing import Any, Dict, List


def compute_project_financials(
    funding_goal_pkr: int,
    approved_budget_pkr: int,
    entries: List[Any],  # LedgerEntryDB rows (need: id, entry_type, source_type, amount_pkr, related_entry_id)
    policy: Any,  # GovernancePolicyDB (needs bidding_threshold_percent)
) -> Dict[str, Any]:
    goal = max(0, int(funding_goal_pkr))
    budget = max(0, int(approved_budget_pkr))

    pledged_pkr = 0
    receipt_confirmed_pkr = 0
    released_approved_pkr = 0
    disbursed_pkr = 0
    source_breakdown = {"citizen": 0, "csr": 0, "government": 0}
    matched_pledge_ids = set()
    entry_by_id = {e.id: e for e in entries}

    for e in entries:
        amount = int(e.amount_pkr)
        if e.entry_type == "pledge":
            pledged_pkr += amount
        elif e.entry_type == "verified_receipt":
            receipt_confirmed_pkr += amount
            if e.related_entry_id:
                matched_pledge_ids.add(e.related_entry_id)
            if e.source_type in source_breakdown:
                source_breakdown[e.source_type] += amount
        elif e.entry_type == "release_approval":
            released_approved_pkr += amount
        elif e.entry_type == "simulated_disbursement":
            disbursed_pkr += amount
        elif e.entry_type == "correction":
            original = entry_by_id.get(e.related_entry_id) if e.related_entry_id else None
            if original is not None and original.entry_type == "pledge":
                pledged_pkr += amount
            elif original is not None and original.entry_type == "verified_receipt":
                receipt_confirmed_pkr += amount
                if original.source_type in source_breakdown:
                    source_breakdown[original.source_type] += amount
            elif original is not None and original.entry_type == "release_approval":
                released_approved_pkr += amount
            elif original is not None and original.entry_type == "simulated_disbursement":
                disbursed_pkr += amount

    outstanding_pledge_pkr = 0
    for e in entries:
        if e.entry_type == "pledge" and e.id not in matched_pledge_ids:
            outstanding_pledge_pkr += int(e.amount_pkr)

    safe_pledged = max(0, pledged_pkr)
    safe_confirmed = max(0, receipt_confirmed_pkr)
    safe_disbursed = max(0, disbursed_pkr)
    available_balance_pkr = max(0, safe_confirmed - safe_disbursed)

    bidding_threshold_pkr = math.ceil((goal * policy.bidding_threshold_percent) / 100)
    bidding_eligible = goal > 0 and safe_confirmed >= bidding_threshold_pkr
    percent_funded = min(100, math.floor((safe_confirmed * 100) / goal)) if goal > 0 else 0

    return {
        "funding_goal_pkr": goal,
        "approved_budget_pkr": budget,
        "pledged_pkr": safe_pledged,
        "outstanding_pledge_pkr": max(0, outstanding_pledge_pkr),
        "receipt_confirmed_pkr": safe_confirmed,
        "released_approved_pkr": max(0, released_approved_pkr),
        "disbursed_pkr": safe_disbursed,
        "available_balance_pkr": available_balance_pkr,
        "bidding_threshold_pkr": bidding_threshold_pkr,
        "bidding_eligible": bidding_eligible,
        "percent_funded": percent_funded,
        "source_breakdown": {
            "citizen": max(0, source_breakdown["citizen"]),
            "csr": max(0, source_breakdown["csr"]),
            "government": max(0, source_breakdown["government"]),
        },
    }
