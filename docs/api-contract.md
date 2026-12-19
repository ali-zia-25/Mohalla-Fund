# Provisional FastAPI REST Integration Contract

> **Status:** Proposed frontend-to-backend integration contract. Endpoint paths, payloads, and status codes must be confirmed with the Python FastAPI + PostgreSQL + Supabase team before production deployment.

Base URL: `VITE_API_BASE_URL` (default `http://localhost:8000/api/v1`)  
Auth: HTTP-only session cookie (`withCredentials: true`) or Bearer token handled by the backend auth middleware.

## Error & Idempotency Expectations

- Standard HTTP error codes: `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, `503`.
- Error body: `{ "detail": "Human-readable message", "errors": { "field": "message" } }`.
- Financial mutations (`POST /projects/{id}/pledges`, `POST /projects/{id}/receipts`, `POST /milestones/{id}/settlements`) send an `Idempotency-Key` header and must be enforced idempotently in PostgreSQL transactions.
- Frontend **never** retries financial mutations automatically and **never** falls back to mock data when REST fails.

## Endpoint Groups

| Group | Method & Path | Role / Auth | Notes |
| --- | --- | --- | --- |
| Auth | `GET /auth/me`, `POST /auth/login`, `POST /auth/logout` | Public / Authenticated | Returns `UserProfile` |
| Registrations | `GET /registrations`, `POST /registrations`, `POST /registrations/{id}/decisions` | Public submit; Guardian list/decide | Never accept `role: captain/guardian` from browser |
| Profiles & Households | `GET /profiles`, `PATCH /profiles/{id}/assignment`, `GET /blocks`, `GET /households`, `POST /households`, `PATCH /households/{id}/verification` | Guardian | Audit event required on every mutation |
| Issues | `GET /issues`, `GET /issues/{id}`, `POST /issues` | Authenticated; Resident create | Initial state `reported` |
| Confirmations | `GET /issues/{id}/confirmations`, `POST /issues/{id}/confirmations` | Verified same-block Resident | Unique `(issue_id, household_id)`; reporter household excluded |
| Triage & Decisions | `POST /issues/{id}/triage`, `POST /issues/{id}/decisions` | Captain | Reason required for severity, exception, defer, reject |
| Cross-Block Voting | `GET /issues/{id}/votes`, `POST /issues/{id}/votes`, `POST /issues/{id}/approvals` | Other-block Resident / Captain | Reject own-block with `403`; enforce 2 distinct-block Captains |
| Projects & Ledger | `GET /projects`, `GET /projects/{id}`, `GET /projects/{id}/ledger`, `POST /projects/{id}/pledges`, `POST /projects/{id}/receipts`, `POST /projects/{id}/ledger` | Resident pledge; Captain receipt/correction | Integer minor units (PKR); append-only DB triggers |
| Bidding & Selection | `GET /projects/{id}/bids`, `POST /projects/{id}/bids`, `POST /projects/{id}/vendor-selection`, `POST /projects/{id}/start` | Vendor bid; 2 Captains select | Reject bids `<70%` confirmed; reject unaffordable selection |
| Milestones & Evidence | `GET /projects/{id}/milestones`, `GET /milestones/{id}/evidence`, `POST /milestones/{id}/evidence`, `PATCH /evidence/{id}/privacy-review`, `POST /milestones/{id}/reviews`, `POST /milestones/{id}/release-approvals`, `POST /milestones/{id}/settlements`, `POST /projects/{id}/complete` | Assigned Vendor upload; 2 Captains review/release/settle | Open dispute blocks release & settlement (`409`) |
| Disputes | `GET /disputes`, `POST /projects/{id}/disputes`, `POST /disputes/{id}/route`, `POST /disputes/{id}/resolve` | Resident/Vendor submit; Guardian route; Non-conflicted Captain resolve | Opening dispute freezes project releases |
| Utility Checks (P1) | `GET /projects/{id}/utility-checks`, `PUT /projects/{id}/utility-checks`, `POST /projects/{id}/utility-proceed` | Captain | Behind `VITE_ENABLE_UTILITY_COORDINATION` flag |
| Public Transparency | `GET /public/transparency`, `GET /public/projects/{id}` | Public (no auth) | Explicit allowlist DTOs; rounded lat/lng; no private refs |
