# Requirements Traceability (`docs/requirements-traceability.md`)

| Req | Feature | Page / Component | Service Function | Test Coverage | Status |
| --- | --- | --- | --- | --- | --- |
| **FR-01** | Auth, registration, verification, profile | `AuthPages.tsx`, `ProtectedRoute.tsx` | `auth.*`, `registrations.*` | `auth-and-rbac.test.ts`, `ui-access.test.tsx` | Complete (Demo) |
| **FR-02** | Issue reporting & photo sanitization | `ReportIssuePage.tsx`, `FileUploader.tsx` | `issues.create`, `sanitizeImageFile` | `governance-and-workflow.test.ts`, `mohalla-fund.spec.ts` | Complete |
| **FR-03** | Interactive Leaflet/OSM map & fallback | `IssueMap.tsx`, `MapAndIssuesPages.tsx` | `issues.list`, `public.getTransparencySnapshot` | `privacy-image-rest.test.ts` | Complete |
| **FR-04** | 5-household confirmation & 14-day archive | `ConfirmationsPage`, `IssueDetailsPage` | `issues.confirm`, `issues.archiveStale` | `governance-and-workflow.test.ts` | Complete |
| **FR-05** | Committee triage & safety exceptions | `CommitteeReviewPage` | `issues.assignSeverity`, `recordSafetyException`, `defer`, `reject` | `governance-and-workflow.test.ts` | Complete |
| **FR-06** | Cross-block voting & dual Captain approval | `VotingPage` | `issues.castVote`, `issues.approveFunding` | `governance-and-workflow.test.ts`, `mohalla-fund.spec.ts` | Complete |
| **FR-07** | Public transparency (allowlisted) | `TransparencyPage`, `PublicProjectDetailPage` | `public.getTransparencySnapshot`, `getPublicProject` | `privacy-image-rest.test.ts`, `ui-access.test.tsx` | Complete |
| **FR-08** | Approved projects & pledge tracking | `ProjectsListPage`, `ProjectDetailPage`, `MyContributionsPage` | `projects.recordPledge` | `ledger-and-procurement.test.ts` | Complete |
| **FR-09** | Append-only simulated Open Ledger | `CaptainLedgerPage`, `LedgerTable` | `projects.recordReceipt`, `recordCorrection` | `ledger-and-procurement.test.ts` | Complete |
| **FR-10** | Vendor dashboard & 70%-gated bidding | `VendorAvailableProjectsPage`, `VendorBidsPage` | `projects.submitBid` | `ledger-and-procurement.test.ts`, `mohalla-fund.spec.ts` | Complete |
| **FR-11** | Dual-Captain vendor selection | `CaptainBidsPage`, `BidComparison` | `projects.approveVendorSelection` | `ledger-and-procurement.test.ts`, `evidence-release-disputes.test.ts` | Complete |
| **FR-12** | Work diary & before/during/after evidence | `VendorWorkDiaryPage`, `EvidenceGallery` | `milestones.uploadEvidence`, `reviewEvidence` | `evidence-release-disputes.test.ts` | Complete |
| **FR-13** | Milestone release, disbursement & completion | `MilestonesAndReleasePage`, `ConfirmDialog` | `milestones.approveRelease`, `recordDisbursement`, `completeProject` | `evidence-release-disputes.test.ts` | Complete |
| **FR-14** | Dispute submission, routing & release freeze | `DisputesPage` | `disputes.submit`, `routeByGuardian`, `resolveByCaptain` | `evidence-release-disputes.test.ts` | Complete |
| **FR-15** | Manual utility coordination (P1 flag) | `UtilityCoordinationPage`, `UtilityChecklist` | `utilities.update`, `recordProceedReason` | Integrated in project & committee views | Complete (P1 Preview) |
