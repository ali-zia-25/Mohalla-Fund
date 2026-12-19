# Business Rules & State Machines (`docs/business-rules.md`)

## 1. Issue State Machine
- States: `reported` → `confirmed` → `under_review` → `approved` | `rejected` | `archived`.
- **Household Confirmation:** 5 independent verified households in the same block move `reported` → `confirmed`. Reporter's household is excluded.
- **Safety-Critical Exception:** Safety-Critical reports may enter `under_review` immediately with a documented reason without waiting for 5 confirmations. Safety exceptions **never** auto-approve funding.
- **14-Day Archival:** Non-critical `reported` issues older than 14 days are eligible for `archived`.
- **Deferral:** Records an audit decision with reason and retains `under_review` state.

## 2. Cross-Block Governance
- Own-block residents cannot vote on funding primarily benefiting their block.
- Own-block Captains cannot approve funding, vendor selection, evidence, release, or dispute resolution for their own block.
- Proposed pilot rule: strict `Yes > No` majority with minimum 2 valid resident ballots (ties fail) + 2 Captain approvals from distinct blocks outside the target block.
- Approving an issue creates **exactly one** `Project` and one MVP `Milestone`.

## 3. Open Wallet & Append-Only Ledger
- All financial calculations use integer PKR (`Math.trunc`), never floating-point arithmetic.
- Pledges **never** increase `receiptConfirmedPkr` and **never** unlock bidding.
- A matched pledge + `verified_receipt` (linked via `relatedEntryId`) counts **once** toward `receiptConfirmedPkr`.
- Committed ledger entries cannot be edited or deleted; `correction` entries must reference `relatedEntryId` and cannot create a negative available balance.
- `availableBalancePkr = max(0, receiptConfirmedPkr - disbursedPkr)`.

## 4. Procurement, Work Diary & Settlement
- **Bidding Gate:** Unlocks only when `receiptConfirmedPkr >= ceil(fundingGoalPkr * 0.70)`.
- **Vendor Selection:** Requires written rationale, 2 distinct-block Captain approvals, and `bid.pricePkr <= availableBalancePkr`.
- **Work Diary:** Only the selected vendor may upload evidence. All 3 stages (`before`, `during`, `after`) + 2 distinct-block Captain approvals are required.
- **Dispute Freeze:** Submitting a dispute immediately sets project status to `disputed` (saving `previousStatusBeforeDispute`) and blocks release approvals and disbursements until resolved by a non-conflicted Captain.
- **Separation of Steps:** Evidence approval, release approval, simulated disbursement, and project completion are strictly separate actions.
