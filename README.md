# Mohalla Fund

**Together, we build better neighbourhoods.**

Mohalla Fund is a mobile-first civic-tech, community crowdfunding, infrastructure management, and transparent local governance frontend application designed for urban and semi-urban Pakistan, demonstrated through fictional **Model Town** (Blocks A, B, C, and D).

> **Important Simulation Disclaimer:** This repository is a **frontend-only** demonstration. All identities, locations, pledges, receipts, CSR records, and disbursements are fictional and simulated locally in browser storage (`VITE_API_MODE=mock`). No real money is collected, held, or transferred, and no live backend is connected.

---

## 1. Problem Statement & Objectives

Neighbourhoods across Pakistan frequently rely on informal WhatsApp groups and verbal promises to report street issues, collect repair funds, and hire local contractors. Without shared records, residents lose visibility into what was reported, who verified it, how much money was actually collected vs. pledged, and whether work was completed properly.

**Objectives:**
- Give residents a structured, privacy-safe way to report and confirm shared public infrastructure issues.
- Prevent conflict-of-interest bias through cross-block voting and dual-Captain approvals from distinct blocks.
- Separate unconfirmed pledges from receipt-confirmed funds using an append-only ledger.
- Gate contractor bidding and milestone settlements behind verifiable funding and before/during/after work evidence.

---

## 2. Three Core Pillars

1. **Open Register** — Publicly inspectable neighbourhood issues, 5-household confirmations, cross-block advisory votes, vendor bids, and committee decision rationales.
2. **Open Wallet** — Append-only simulated project ledger using integer PKR math, keeping unconfirmed pledges distinct from receipt-confirmed funds and unlocking bidding strictly at 70% confirmed funding.
3. **Open Work Diary** — Assigned contractor before/during/after photo evidence, dual-Captain evidence review, separate release approval, and separate simulated disbursement.

---

## 3. Complete Implemented Feature List

- **Public Landing Page:** Hero with original neighbourhood SVG illustration & live demo snapshot, Three Core Pillars, 4-step How It Works timeline, adaptive Active Neighbourhood Projects showcase (single-project featured layout + multi-project grid + empty state), Accountability overview, FAQ accordion, and responsive sticky navigation.
- **Public Community Map (`/explore`) & Transparency Portal (`/transparency`):** Leaflet + OpenStreetMap map with block polygons, category/block/severity/status filters, tile-failure retry & list fallback, Recharts visualizations, and allowlisted public DTOs.
- **Authentication & Registration (`/login`, `/register`, `/pending`, `/profile`):** Resident and vendor registration requests (no self-selected Captain/Guardian roles, no password persistence), Guardian approval/rejection workflow, password visibility toggle, and a Demo Account Selector (automatically disabled in REST mode).
- **Issue Reporting (`/report`):** Zod-validated form, local `<canvas>` image re-encoding to strip EXIF/GPS metadata, interactive map pin + manual coordinate fallback, safety-critical emergency warning, and public privacy preview.
- **Household Confirmations (`/confirmations`):** Same-block verified household confirmation (1 per household, reporting household excluded, 5 confirmations unlock normal review), plus 14-day non-critical archive policy with injectable clock.
- **Committee Triage & Cross-Block Voting (`/committee/review`, `/voting`):** Human-assigned severity triage, safety-critical review exceptions (never auto-approving funding), own-block voting/approval conflict locks, advisory majority rule (`≥2` ballots, ties fail), and atomic 1-issue-to-1-project conversion.
- **Open Wallet & Append-Only Ledger (`/projects`, `/projects/:id`, `/contributions`, `/committee/ledger`):** Citizen pledges, Captain simulated citizen/CSR receipts, matched pledge+receipt single-counting, append-only corrections referencing original entries, and 70% receipt-confirmed bidding gate.
- **Vendor Procurement & Work Diary (`/vendor/available`, `/vendor/bids`, `/vendor/assigned`, `/vendor/work-diary`, `/committee/bids`):** 70%-gated bidding, dual-Captain vendor selection with affordability check, and before/during/after photo uploads.
- **Milestones, Settlement, Disputes & Utility Checks (`/committee/evidence`, `/committee/milestones`, `/disputes`, `/committee/utilities`):** Separate evidence review, release approval, simulated disbursement, and project completion; immediate release freeze on open disputes; P1 manual utility coordination checklist behind `VITE_ENABLE_UTILITY_COORDINATION`.
- **Guardian Administration (`/guardian/*`):** Registration review, user/role/block/household management, dispute routing, audit history, and configurable demo governance policy settings.

---

## 4. User Roles & Permissions

| Role | Permitted Actions | Key Restrictions |
| --- | --- | --- |
| **Public Visitor** | View landing page, community map, and transparency portal | Allowlisted fields only; no private emails, phones, receipts, or unreviewed photos |
| **Resident (Verified)** | Report issues, confirm own-block issues, vote on other blocks, pledge funds, submit disputes | Cannot confirm own household's report, cannot vote on own block, cannot approve funding/releases |
| **Captain (Verified)** | Triage severity, record safety exceptions, approve other-block funding/vendors/evidence/releases, record simulated receipts/disbursements, resolve other-block disputes | Cannot approve decisions for own block; cannot act alone where 2 distinct-block Captains are required |
| **Vendor (Verified)** | Browse projects, submit bids (≥70% confirmed), upload Work Diary evidence for assigned projects, submit disputes | Cannot upload evidence for unassigned projects; cannot approve own evidence or release funds |
| **Guardian (Verified)** | Verify registrations, manage roles/blocks/households, route disputes, inspect audit logs, adjust demo policy defaults | Cannot independently approve funding, release money, or erase financial history |

---

## 5. End-to-End Application Workflow

1. **Report:** Ayesha (Resident, Block B) reports a Safety-Critical sewerage issue (`MF-ISS-102`) with photo and map pin.
2. **Confirm:** Five independent verified Block B households confirm the issue (`5/5`).
3. **Vote & Approve:** Own-block voting by Block B residents is rejected; residents from Blocks A, C, and D cast advisory ballots (`≥2`, strict Yes majority). Block B Captain Tariq is blocked; Captains Sara (Block C) and Omar (Block A) approve to create one Rs. 50,000 project.
4. **Fund:** Pledges remain separate from verified receipts. Bidding stays locked below 70% (`Rs. 35,000`) and unlocks once simulated receipts reach `Rs. 35,000`.
5. **Procure:** Vendors submit quotes; two distinct-block Captains select an affordable vendor with written rationale.
6. **Execute & Settle:** Selected vendor uploads Before, During, and After photos. Two Captains approve evidence, approve release separately, record simulated disbursement separately, and mark the project completed.

---

## 6. Technology Stack

Installed versions from `package.json`:
- **React:** `^18.3.1` + **React DOM:** `^18.3.1`
- **Vite:** `^8.4.4` + **TypeScript:** `^5.7.0`
- **Tailwind CSS:** `^3.4.17`
- **React Router:** `^7.18.8`
- **TanStack Query:** `^5.90.0` + **Zustand:** `^5.0.0`
- **React Hook Form:** `^7.54.2` + **Zod:** `^4.6.7`
- **Leaflet:** `^1.9.4` + **React Leaflet:** `^4.2.1` (OpenStreetMap tiles)
- **Recharts:** `^2.15.0`
- **Lucide React:** `^0.468.0` + **Sonner:** `^2.0.0`
- **Testing & Linting:** Vitest `^5.1.2`, React Testing Library `^16.1.0`, Playwright `^1.66.1`, `@axe-core/playwright` `^4.14.1`, ESLint `^9.0.0`

---

## 7. Frontend Architecture & Folder Structure

The UI consumes a single asynchronous `MohallaService` contract ([src/services/contracts/index.ts](src/services/contracts/index.ts)) via TanStack Query hooks ([src/hooks/useQueries.ts](src/hooks/useQueries.ts)), switching between `mockService` and `restService` based on `VITE_API_MODE`.

```text
Mohalla_Fund/
  public/logo.svg
  src/
    app/            # AppProviders (TanStack Query + Sonner) & AppRouter
    components/
      charts/       # Recharts issue & funding visualizations
      layout/       # AppShell & PublicShell
      maps/         # Lazy-loaded Leaflet IssueMap
      shared/       # DomainCards, FileUploader, Logo, ProtectedRoute
      ui/           # Design system primitives (Button, Card, ConfirmDialog, etc.)
    config/         # Environment config (env.ts)
    hooks/          # Query & mutation hooks (useQueries.ts)
    pages/          # Route-split feature pages
    policies/       # Governance state machines, integer math & RBAC matrix
    schemas/        # Zod validation schemas
    services/
      contracts/    # Shared async TypeScript service contract
      mock/         # localStorage mock implementation + Model Town seed
      rest/         # Axios REST client + provisional FastAPI adapter
    stores/         # Zustand UI store (sidebar, drawer, search)
    styles/         # Tailwind base + CSS design tokens
    tests/          # Vitest unit & RTL integration tests
    types/          # Domain & allowlisted Public DTO types
    utils/          # PKR formatting, canvas image sanitization, privacy allowlists
  e2e/              # Playwright E2E + responsive + axe-core suite
  docs/             # API contract, business rules, permissions, traceability, open decisions
  screenshots/      # Captured desktop screenshots
```

---

## 8. Prerequisites, Installation & Local Development

**Prerequisites:** Node.js 20+ (tested on Node.js v24.12.0) and npm.

### Standard Commands
```bash
npm install
npm run dev
```

### Windows PowerShell (when `npm.ps1` execution policy is restricted)
```powershell
npm.cmd install
npm.cmd run dev
```

Open the local URL: **http://localhost:5173/**

---

## 9. Demo Accounts (Fictional Model Town)

Use the **Demo Account Selector** on `/login` (available only when `VITE_API_MODE=mock`):

| Name | Email | Role | Block | Household |
| --- | --- | --- | --- | --- |
| Ayesha Khan | `ayesha.demo@modeltown.test` | Resident | B | `B-01` |
| Bilal Ahmed | `bilal.demo@modeltown.test` | Resident | A | `A-01` |
| Zainab Tariq | `zainab.demo@modeltown.test` | Resident | C | `C-01` |
| Hamza Raza | `hamza.demo@modeltown.test` | Resident | D | `D-01` |
| Nadia Siddiqui | `nadia.b2@modeltown.test` | Resident | B | `B-02` |
| Sara Malik | `sara.captain@modeltown.test` | Captain | C | `C-02` |
| Omar Hayat | `omar.captain@modeltown.test` | Captain | A | `A-02` |
| Tariq Mehmood | `tariq.captain@modeltown.test` | Captain | B | `B-01` |
| Ali Contractors | `ali.vendor@modeltown.test` | Vendor | — | — |
| Crescent Civic Works | `crescent.vendor@modeltown.test` | Vendor | — | — |
| Demo Guardian | `guardian@modeltown.test` | Guardian | — | — |

---

## 10. Environment Variables, Mock Mode & REST Mode

Copy `.env.example` to `.env`:

```env
VITE_API_MODE=mock
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_ENABLE_UTILITY_COORDINATION=true
```

- **Mock Mode (`VITE_API_MODE=mock`):** Persists demo records in `localStorage` under versioned keys, enforces role/block/household/financial invariants in `mockService`, and provides **Walkthrough** and **Reset** controls.
- **REST Mode (`VITE_API_MODE=rest`):** Routes all queries and mutations through `restService` (`Axios` with `AbortSignal`, `Idempotency-Key` headers on financial mutations, and HTTP status error mapping). Demo account switching is disabled, and failed API calls **never** silently fall back to mock data.
- **Planned FastAPI + SQL Backend:** Expected to implement FastAPI REST endpoints, PostgreSQL transactional append-only ledger constraints, and Supabase Auth/Storage. See [docs/api-contract.md](docs/api-contract.md) for the provisional endpoint contract.

---

## 11. Governance, Financial & Privacy Rules

- **Integer PKR Math:** All ledger totals use `Math.trunc` integer PKR arithmetic.
- **Pledge vs. Receipt Separation:** Pledges do not increase `receiptConfirmedPkr` or unlock bidding; a matched pledge + receipt counts once.
- **Append-Only Ledger:** Committed entries cannot be edited or deleted; corrections reference `relatedEntryId`.
- **Privacy & Security Limitations:** Browser-side RBAC, `localStorage` persistence, and `<canvas>` EXIF/GPS stripping are demo safeguards only — they do not replace server-side authorization, database constraints, or human privacy review of visible faces/addresses in photos. See [docs/permissions.md](docs/permissions.md) and [docs/business-rules.md](docs/business-rules.md).

---

## 12. Testing & Production Build Commands

```bash
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint across src and e2e
npm run build       # Production Vite bundle
npm run test        # Vitest unit & integration tests
npm run test:e2e    # Playwright E2E, responsive & axe-core suite
```

*(On Windows PowerShell with restricted script execution, replace `npm` with `npm.cmd`.)*

---

## 13. Troubleshooting

- **`npm` blocked by PowerShell execution policy:** Use `npm.cmd` instead of `npm`.
- **Map tiles fail to load offline:** The Leaflet map shows a **Retry map** button and keeps the accessible issue list and manual coordinate inputs usable.
- **Demo state feels stale after testing:** Click **Reset** in the top navigation bar (or clear `localStorage`) to restore the fresh Model Town seed.

---

## 14. Screenshots

Screenshots captured from the running application are stored in `screenshots/`:
- `screenshots/landing.png` — Public landing page
- `screenshots/login.png` — Sign-in & Demo Account Selector
- `screenshots/register.png` — Resident / Vendor registration
- `screenshots/transparency.png` — Public Transparency Portal
- `screenshots/resident.png` — Resident dashboard
- `screenshots/report.png` — Issue reporting form & map picker
- `screenshots/map.png` — Interactive neighbourhood map
- `screenshots/captain.png` — Captain committee dashboard
- `screenshots/vendor.png` — Vendor dashboard
- `screenshots/guardian.png` — Guardian administration dashboard

---

## 15. Current Status, Known Limitations & Future Enhancements

- **Current Status:** All 6 build phases and 4 refinement phases complete; frontend verified with Vitest, TypeScript, ESLint, Vite build, and Playwright + axe-core.
- **Known Limitations:** No live FastAPI/PostgreSQL backend is running in this workspace (REST mode is verified via mocked HTTP tests only); `localStorage` is not a security boundary; external PRD/Project Brief source files were not present in the workspace directory.
- **Future Enhancements:** Live FastAPI + PostgreSQL + Supabase integration, multi-stage project milestones, WhatsApp/SMS notifications, and finalized committee governance policies (see [docs/open-decisions.md](docs/open-decisions.md)).
