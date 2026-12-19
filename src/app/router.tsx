import React, { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../components/shared/ProtectedRoute';
import { LoadingSkeleton } from '../components/ui';

const LandingPage = lazy(() => import('../pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const LoginPage = lazy(() => import('../pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('../pages/AuthPages').then((m) => ({ default: m.RegisterPage })));
const PendingVerificationPage = lazy(() =>
  import('../pages/AuthPages').then((m) => ({ default: m.PendingVerificationPage })),
);
const UnauthorizedPage = lazy(() => import('../pages/AuthPages').then((m) => ({ default: m.UnauthorizedPage })));
const ProfilePage = lazy(() => import('../pages/AuthPages').then((m) => ({ default: m.ProfilePage })));
const RoleDashboardPage = lazy(() =>
  import('../pages/DashboardPages').then((m) => ({ default: m.RoleDashboardPage })),
);
const ReportIssuePage = lazy(() =>
  import('../pages/ReportIssuePage').then((m) => ({ default: m.ReportIssuePage })),
);
const NeighbourhoodMapPage = lazy(() =>
  import('../pages/MapAndIssuesPages').then((m) => ({ default: m.NeighbourhoodMapPage })),
);
const MyIssuesPage = lazy(() =>
  import('../pages/MapAndIssuesPages').then((m) => ({ default: m.MyIssuesPage })),
);
const IssueDetailsPage = lazy(() =>
  import('../pages/MapAndIssuesPages').then((m) => ({ default: m.IssueDetailsPage })),
);
const ConfirmationsPage = lazy(() =>
  import('../pages/GovernancePages').then((m) => ({ default: m.ConfirmationsPage })),
);
const VotingPage = lazy(() => import('../pages/GovernancePages').then((m) => ({ default: m.VotingPage })));
const CommitteeReviewPage = lazy(() =>
  import('../pages/CommitteePages').then((m) => ({ default: m.CommitteeReviewPage })),
);
const UtilityCoordinationPage = lazy(() =>
  import('../pages/CommitteePages').then((m) => ({ default: m.UtilityCoordinationPage })),
);
const TransparencyPage = lazy(() =>
  import('../pages/TransparencyPages').then((m) => ({ default: m.TransparencyPage })),
);
const PublicProjectDetailPage = lazy(() =>
  import('../pages/TransparencyPages').then((m) => ({ default: m.PublicProjectDetailPage })),
);
const ProjectsListPage = lazy(() =>
  import('../pages/ProjectsAndLedgerPages').then((m) => ({ default: m.ProjectsListPage })),
);
const ProjectDetailPage = lazy(() =>
  import('../pages/ProjectsAndLedgerPages').then((m) => ({ default: m.ProjectDetailPage })),
);
const MyContributionsPage = lazy(() =>
  import('../pages/ProjectsAndLedgerPages').then((m) => ({ default: m.MyContributionsPage })),
);
const CaptainLedgerPage = lazy(() =>
  import('../pages/ProjectsAndLedgerPages').then((m) => ({ default: m.CaptainLedgerPage })),
);
const VendorAvailableProjectsPage = lazy(() =>
  import('../pages/VendorPages').then((m) => ({ default: m.VendorAvailableProjectsPage })),
);
const VendorBidsPage = lazy(() =>
  import('../pages/VendorPages').then((m) => ({ default: m.VendorBidsPage })),
);
const VendorAssignedProjectsPage = lazy(() =>
  import('../pages/VendorPages').then((m) => ({ default: m.VendorAssignedProjectsPage })),
);
const VendorWorkDiaryPage = lazy(() =>
  import('../pages/VendorPages').then((m) => ({ default: m.VendorWorkDiaryPage })),
);
const CaptainBidsPage = lazy(() =>
  import('../pages/VendorPages').then((m) => ({ default: m.CaptainBidsPage })),
);
const MilestonesAndReleasePage = lazy(() =>
  import('../pages/MilestonesAndDisputesPages').then((m) => ({ default: m.MilestonesAndReleasePage })),
);
const DisputesPage = lazy(() =>
  import('../pages/MilestonesAndDisputesPages').then((m) => ({ default: m.DisputesPage })),
);
const GuardianRegistrationsPage = lazy(() =>
  import('../pages/GuardianPages').then((m) => ({ default: m.GuardianRegistrationsPage })),
);
const GuardianUsersPage = lazy(() =>
  import('../pages/GuardianPages').then((m) => ({ default: m.GuardianUsersPage })),
);
const GuardianHouseholdsPage = lazy(() =>
  import('../pages/GuardianPages').then((m) => ({ default: m.GuardianHouseholdsPage })),
);
const GuardianAuditPage = lazy(() =>
  import('../pages/GuardianPages').then((m) => ({ default: m.GuardianAuditPage })),
);
const GuardianSettingsPage = lazy(() =>
  import('../pages/GuardianPages').then((m) => ({ default: m.GuardianSettingsPage })),
);

function PageLoader() {
  return (
    <div className="max-w-5xl mx-auto p-6 sm:p-10">
      <LoadingSkeleton rows={4} />
    </div>
  );
}

export function AppRouter() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/pending" element={<PendingVerificationPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
        <Route path="/explore" element={<NeighbourhoodMapPage publicView />} />
        <Route path="/transparency" element={<TransparencyPage />} />
        <Route path="/transparency/projects/:id" element={<PublicProjectDetailPage />} />
        <Route path="/issues/:id" element={<IssueDetailsPage />} />

        {/* Authenticated shared */}
        <Route
          path="/app"
          element={
            <ProtectedRoute roles={['resident', 'captain', 'vendor', 'guardian']}>
              <RoleDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/map"
          element={
            <ProtectedRoute roles={['resident', 'captain', 'vendor', 'guardian']}>
              <NeighbourhoodMapPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/issues"
          element={
            <ProtectedRoute roles={['resident', 'captain', 'vendor', 'guardian']}>
              <NeighbourhoodMapPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects"
          element={
            <ProtectedRoute roles={['resident', 'captain', 'vendor', 'guardian']}>
              <ProjectsListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/:id"
          element={
            <ProtectedRoute roles={['resident', 'captain', 'vendor', 'guardian']}>
              <ProjectDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/disputes"
          element={
            <ProtectedRoute roles={['resident', 'captain', 'vendor', 'guardian']}>
              <DisputesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute roles={['resident', 'captain', 'vendor', 'guardian']}>
              <ProfilePage />
            </ProtectedRoute>
          }
        />

        {/* Resident routes */}
        <Route
          path="/report"
          element={
            <ProtectedRoute roles={['resident']}>
              <ReportIssuePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-issues"
          element={
            <ProtectedRoute roles={['resident']}>
              <MyIssuesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/confirmations"
          element={
            <ProtectedRoute roles={['resident']}>
              <ConfirmationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/contributions"
          element={
            <ProtectedRoute roles={['resident']}>
              <MyContributionsPage />
            </ProtectedRoute>
          }
        />

        {/* Voting & Funding Decisions (Resident + Captain) */}
        <Route
          path="/voting"
          element={
            <ProtectedRoute roles={['resident', 'captain']}>
              <VotingPage />
            </ProtectedRoute>
          }
        />

        {/* Captain routes */}
        <Route
          path="/committee/review"
          element={
            <ProtectedRoute roles={['captain']}>
              <CommitteeReviewPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/committee/utilities"
          element={
            <ProtectedRoute roles={['captain']}>
              <UtilityCoordinationPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/committee/ledger"
          element={
            <ProtectedRoute roles={['captain']}>
              <CaptainLedgerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/committee/bids"
          element={
            <ProtectedRoute roles={['captain']}>
              <CaptainBidsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/committee/evidence"
          element={
            <ProtectedRoute roles={['captain']}>
              <MilestonesAndReleasePage mode="evidence" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/committee/milestones"
          element={
            <ProtectedRoute roles={['captain']}>
              <MilestonesAndReleasePage mode="milestones" />
            </ProtectedRoute>
          }
        />

        {/* Vendor routes */}
        <Route
          path="/vendor/available"
          element={
            <ProtectedRoute roles={['vendor']}>
              <VendorAvailableProjectsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/bids"
          element={
            <ProtectedRoute roles={['vendor']}>
              <VendorBidsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/assigned"
          element={
            <ProtectedRoute roles={['vendor']}>
              <VendorAssignedProjectsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/work-diary"
          element={
            <ProtectedRoute roles={['vendor']}>
              <VendorWorkDiaryPage />
            </ProtectedRoute>
          }
        />

        {/* Guardian routes */}
        <Route
          path="/guardian/registrations"
          element={
            <ProtectedRoute roles={['guardian']}>
              <GuardianRegistrationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guardian/users"
          element={
            <ProtectedRoute roles={['guardian']}>
              <GuardianUsersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guardian/vendors"
          element={
            <ProtectedRoute roles={['guardian']}>
              <GuardianUsersPage vendorsOnly />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guardian/households"
          element={
            <ProtectedRoute roles={['guardian']}>
              <GuardianHouseholdsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guardian/disputes"
          element={
            <ProtectedRoute roles={['guardian']}>
              <DisputesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guardian/audit"
          element={
            <ProtectedRoute roles={['guardian']}>
              <GuardianAuditPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guardian/settings"
          element={
            <ProtectedRoute roles={['guardian']}>
              <GuardianSettingsPage />
            </ProtectedRoute>
          }
        />

        {/* Legacy Phase 1 redirect */}
        <Route path="/admin/accounts" element={<Navigate to="/guardian/users" replace />} />
        <Route path="/reports" element={<Navigate to="/my-issues" replace />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
