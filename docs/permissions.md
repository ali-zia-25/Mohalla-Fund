# Role & Permission Matrix (`docs/permissions.md`)

Authorization is defined centrally in `src/policies/permissions.ts` and mirrored inside `src/services/mock/index.ts`.

> **Security Note:** Frontend route guards and permission checks are usability safeguards only. Production security requires server-side FastAPI + PostgreSQL Row-Level Security / policy enforcement.

## Role Matrix

| Capability | Public Visitor | Resident (Verified) | Captain (Verified) | Vendor (Verified) | Guardian (Verified) |
| --- | --- | --- | --- | --- | --- |
| View public transparency & map | Yes (allowlisted) | Yes | Yes | Yes | Yes |
| Report infrastructure issue | No | Yes | No | No | No |
| Confirm issue (same block, 1/household, non-reporter) | No | Yes | No | No | No |
| Cast advisory funding vote (other block only) | No | Yes | No | No | No |
| Assign official severity / safety exception / defer / reject | No | No | Yes | No | No |
| Approve issue funding (other block, 2 distinct Captains) | No | No | Yes | No | No |
| Create simulated pledge | No | Yes | No | No | No |
| Record simulated receipt / CSR / append-only correction | No | No | Yes | No | No |
| Submit bid (when project ≥70% receipt-confirmed) | No | No | No | Yes | No |
| Select vendor (other block, 2 distinct Captains, affordable) | No | No | Yes | No | No |
| Upload Work Diary evidence (assigned project only) | No | No | No | Yes | No |
| Review evidence / approve release / record disbursement | No | No | Yes (other block) | No | No |
| Submit dispute | No | Yes | No | Yes | No |
| Route dispute | No | No | No | No | Yes |
| Resolve dispute (other block) | No | No | Yes | No | No |
| Verify registrations, manage roles/households, view audit | No | No | No | No | Yes |
| Independently approve funding or release money | **Never** | **Never** | **Never (needs 2)** | **Never** | **Never** |
