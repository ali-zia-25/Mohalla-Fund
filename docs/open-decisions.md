# Open Product & Governance Decisions (`docs/open-decisions.md`)

The following items represent proposed pilot defaults or unresolved decisions that must be finalized by the product, legal, and backend teams before production launch:

1. **Governance Thresholds:** Pilot defaults (`5` confirmations, `14`-day archive, minimum `2` ballots with strict majority, `2` distinct-block Captain approvals, `70%` bidding unlock) are configurable via `src/policies/governance.ts` and Guardian Settings, not finalized policy.
2. **Committee Selection & Rotation:** No automated election, recall, or rotation algorithm is implemented in MVP.
3. **Household Verification Policy:** Demo uses Guardian-assigned household labels without CNIC or utility-bill document collection.
4. **Legal Fund Custody & Payment Rails:** Demo simulates all pledges, receipts, and disbursements locally; no JazzCash, Easypaisa, bank, or escrow integration exists.
5. **Receipt Verification Responsibility:** Exact operational audit rules for Captains recording citizen/CSR receipts require legal and committee sign-off.
6. **Manual Utility Coordination (FR-15):** Implemented behind `VITE_ENABLE_UTILITY_COORDINATION` as a P1 demo preview; not an approved production requirement.
7. **Backend API Contract:** Endpoint paths and schemas in `docs/api-contract.md` are provisional until confirmed by the Python FastAPI team.
8. **Production Notifications:** WhatsApp, SMS, and email alerts are deferred from MVP.
