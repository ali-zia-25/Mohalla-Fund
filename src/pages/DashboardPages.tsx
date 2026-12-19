import React, { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Building2,
  CheckSquare,
  ClipboardCheck,
  FilePlus2,
  Gavel,
  Hammer,
  ShieldAlert,
  UserPlus,
  Users,
  Vote,
  Wallet,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { IssuesByCategoryChart } from '../components/charts/AnalyticsCharts';
import { IssueCard, ProjectCard } from '../components/shared/DomainCards';
import {
  Button,
  Card,
  DemoModeBanner,
  LoadingSkeleton,
  PageHeader,
  StatCard,
  StatusBadge,
} from '../components/ui';
import {
  useAuditEvents,
  useBids,
  useConfirmations,
  useCurrentUser,
  useDisputes,
  useIssues,
  useLedger,
  usePolicy,
  useProjects,
  useRequests,
  useUsers,
} from '../hooks/useQueries';
import { computeProjectFinancials } from '../policies/governance';
import { canConfirmIssue, canVoteOnIssueFunding, ROLE_LABELS } from '../policies/permissions';
import { formatPkr } from '../utils/format';

const LazyIssueMap = lazy(() => import('../components/maps/IssueMap'));

export function RoleDashboardPage() {
  const { data: user } = useCurrentUser();
  if (!user) return null;

  switch (user.role) {
    case 'resident':
      return <ResidentDashboard />;
    case 'captain':
      return <CaptainDashboard />;
    case 'vendor':
      return <VendorDashboard />;
    case 'guardian':
      return <GuardianDashboard />;
  }
}

/* ================= Resident Dashboard ================= */

function ResidentDashboard() {
  const { data: user } = useCurrentUser();
  const { data: issues = [], isLoading } = useIssues();
  const { data: confirmations = [] } = useConfirmations();
  const { data: projects = [] } = useProjects();
  const { data: ledger = [] } = useLedger();
  const { data: policy } = usePolicy();

  if (!user) return null;

  const myIssues = issues.filter((i) => i.reporterId === user.id);
  const myPledgesPkr = ledger
    .filter((e) => e.donorUserId === user.id && e.entryType === 'pledge')
    .reduce((sum, e) => sum + e.amountPkr, 0);
  const pendingConfirmations = issues.filter(
    (i) =>
      (i.status === 'reported' || i.status === 'confirmed') &&
      canConfirmIssue(user, i).allowed &&
      !confirmations.some((c) => c.issueId === i.id && c.householdId === user.householdId),
  );
  const pendingVotes = issues.filter(
    (i) => (i.status === 'confirmed' || i.status === 'under_review') && canVoteOnIssueFunding(user, i).allowed,
  );

  return (
    <AppShell title="Resident Overview">
      <div className="mb-4">
        <DemoModeBanner />
      </div>
      <PageHeader
        eyebrow={`${ROLE_LABELS[user.role]} · Block ${user.blockId || 'Unassigned'} · ${user.verificationStatus.toUpperCase()}`}
        title={`Assalam-o-Alaikum, ${user.name.split(' ')[0]}`}
        description="Track neighbourhood issues, confirm reports in your block, vote on other blocks, and follow Open Wallet progress."
        actions={
          <Link to="/report">
            <Button>
              <FilePlus2 className="w-4 h-4" /> Report an Issue
            </Button>
          </Link>
        }
      />

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="My Reported Issues"
              value={myIssues.length}
              subtitle={`${issues.length} total in Model Town`}
              icon={<ClipboardCheck className="w-5 h-5" />}
              tone="emerald"
            />
            <StatCard
              label="Pending Confirmations"
              value={pendingConfirmations.length}
              subtitle={`Eligible in Block ${user.blockId}`}
              icon={<CheckSquare className="w-5 h-5" />}
              tone="warning"
            />
            <StatCard
              label="Eligible Cross-Block Votes"
              value={pendingVotes.length}
              subtitle="Other blocks only"
              icon={<Vote className="w-5 h-5" />}
              tone="info"
            />
            <StatCard
              label="My Simulated Pledges"
              value={formatPkr(myPledgesPkr)}
              subtitle={`${projects.length} active project(s)`}
              icon={<Wallet className="w-5 h-5" />}
              tone="gold"
              tabular
            />
          </div>

          <div className="p-3.5 rounded-xl bg-civic-soft border border-civic-emerald/20 text-xs text-civic-forest flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Governance rule:</strong> You can confirm issues inside Block {user.blockId},
              but funding votes are restricted to other blocks to prevent conflict of interest.
            </span>
            <div className="flex items-center gap-3 font-semibold">
              <Link to="/confirmations" className="text-civic-emerald hover:underline">Confirmations →</Link>
              <Link to="/voting" className="text-civic-emerald hover:underline">Voting →</Link>
              <Link to="/contributions" className="text-civic-emerald hover:underline">My Pledges →</Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="p-5 lg:col-span-8 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-civic-text">Model Town Neighbourhood Map</h2>
                <Link to="/map" className="text-xs font-semibold text-civic-emerald hover:underline">
                  Full map →
                </Link>
              </div>
              <Suspense fallback={<LoadingSkeleton rows={2} />}>
                <LazyIssueMap issues={issues} heightClass="h-[290px]" />
              </Suspense>
            </Card>
            <div className="lg:col-span-4 space-y-4">
              <IssuesByCategoryChart issues={issues} />
            </div>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-civic-text">Featured Active Projects</h2>
              <Link to="/projects" className="text-xs font-semibold text-civic-emerald hover:underline">
                View all →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.slice(0, 3).map((p) => {
                const fin = computeProjectFinancials(
                  p.fundingGoalPkr,
                  p.approvedBudgetPkr,
                  ledger.filter((e) => e.projectId === p.id),
                  policy,
                );
                return <ProjectCard key={p.id} project={p} financials={fin} />;
              })}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-civic-text">Recent Neighbourhood Issues</h2>
              <Link to="/map" className="text-xs font-semibold text-civic-emerald hover:underline">
                Explore register →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {issues.slice(0, 3).map((issue) => (
                <IssueCard
                  key={issue.id}
                  issue={issue}
                  confirmationCount={confirmations.filter((c) => c.issueId === issue.id).length}
                />
              ))}
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}

/* ================= Captain Dashboard ================= */

function CaptainDashboard() {
  const { data: user } = useCurrentUser();
  const { data: issues = [] } = useIssues();
  const { data: projects = [] } = useProjects();
  const { data: disputes = [] } = useDisputes();
  const { data: bids = [] } = useBids();

  const safetyCritical = issues.filter(
    (i) => i.reportedSeverity === 'Safety-Critical' || i.officialSeverity === 'Safety-Critical',
  );
  const pendingReview = issues.filter(
    (i) => i.status === 'reported' || i.status === 'confirmed' || i.status === 'under_review',
  );
  const openDisputes = disputes.filter((d) => d.status !== 'resolved');

  return (
    <AppShell title="Committee Overview">
      <div className="mb-4"><DemoModeBanner /></div>
      <PageHeader
        eyebrow={`Captain Workspace · Block ${user?.blockId || '—'}`}
        title={`Committee Dashboard — ${user?.name}`}
        description="Triage safety-critical reports, approve non-conflicted decisions, verify simulated receipts, and review contractor work evidence."
        actions={
          <Link to="/committee/review">
            <Button>Open Issue Review Queue</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Pending Issue Reviews"
          value={pendingReview.length}
          icon={<ClipboardCheck className="w-5 h-5" />}
          tone="emerald"
        />
        <StatCard
          label="Safety-Critical Alerts"
          value={safetyCritical.length}
          subtitle="Immediate review eligible"
          icon={<ShieldAlert className="w-5 h-5" />}
          tone="danger"
        />
        <StatCard
          label="Vendor Bids Submitted"
          value={bids.length}
          subtitle={`${projects.length} active project(s)`}
          icon={<Gavel className="w-5 h-5" />}
          tone="info"
        />
        <StatCard
          label="Open Disputes"
          value={openDisputes.length}
          subtitle={openDisputes.length ? 'Release actions frozen' : 'All clear'}
          icon={<AlertTriangle className="w-5 h-5" />}
          tone={openDisputes.length ? 'danger' : 'emerald'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="p-5 lg:col-span-7 space-y-3">
          <h2 className="text-base font-bold text-civic-text">Committee Queues</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { to: '/committee/review', label: 'Severity Triage & Exceptions', count: pendingReview.length },
              { to: '/voting', label: 'Cross-Block Funding Decisions', count: issues.filter((i) => i.status === 'confirmed' || i.status === 'under_review').length },
              { to: '/committee/ledger', label: 'Simulated Receipts & Ledger', count: projects.length },
              { to: '/committee/milestones', label: 'Evidence & Milestone Release', count: projects.length },
            ].map((q) => (
              <Link
                key={q.to}
                to={q.to}
                className="p-4 rounded-xl border border-civic-border bg-civic-bg/60 hover:bg-civic-soft hover:border-civic-emerald/40 transition-colors flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-civic-text">{q.label}</p>
                  <p className="text-xs text-civic-muted mt-0.5 tabular-nums">{q.count} item(s)</p>
                </div>
                <ArrowRight className="w-4 h-4 text-civic-emerald shrink-0" />
              </Link>
            ))}
          </div>
        </Card>
        <div className="lg:col-span-5">
          <IssuesByCategoryChart issues={issues} />
        </div>
      </div>
    </AppShell>
  );
}

/* ================= Vendor Dashboard ================= */

function VendorDashboard() {
  const { data: user } = useCurrentUser();
  const { data: projects = [] } = useProjects();
  const { data: bids = [] } = useBids();
  const { data: ledger = [] } = useLedger();
  const { data: policy } = usePolicy();

  const availableCount = projects.filter((p) => {
    const fin = computeProjectFinancials(
      p.fundingGoalPkr,
      p.approvedBudgetPkr,
      ledger.filter((e) => e.projectId === p.id),
      policy,
    );
    return !p.selectedVendorId && fin.biddingEligible;
  }).length;
  const myBids = bids.filter((b) => b.vendorId === user?.id);
  const assigned = projects.filter((p) => p.selectedVendorId === user?.id);

  return (
    <AppShell title="Vendor Overview">
      <div className="mb-4"><DemoModeBanner /></div>
      <PageHeader
        eyebrow="Vendor / Contractor Workspace"
        title={`Welcome, ${user?.businessName || user?.name}`}
        description="Browse projects unlocked at 70% confirmed funding, submit transparent bids, and upload work diary evidence for assigned projects."
        actions={
          <Link to="/vendor/available">
            <Button>Browse Available Projects</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <StatCard
          label="Open Bidding Opportunities"
          value={availableCount}
          subtitle="≥70% receipt-confirmed"
          icon={<Briefcase className="w-5 h-5" />}
          tone="emerald"
        />
        <StatCard
          label="My Submitted Bids"
          value={myBids.length}
          icon={<Gavel className="w-5 h-5" />}
          tone="info"
        />
        <StatCard
          label="Assigned Projects"
          value={assigned.length}
          subtitle="Eligible for Work Diary"
          icon={<Hammer className="w-5 h-5" />}
          tone="gold"
        />
      </div>

      {assigned.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {assigned.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              financials={computeProjectFinancials(
                p.fundingGoalPkr,
                p.approvedBudgetPkr,
                ledger.filter((e) => e.projectId === p.id),
                policy,
              )}
            />
          ))}
        </div>
      ) : (
        <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-civic-text">Ready to bid on community repairs</h2>
            <p className="text-sm text-civic-muted mt-1">
              You currently have no assigned projects. Projects where receipt-confirmed funds are
              still below 70% remain locked for bidding — pledges alone do not unlock bidding.
            </p>
          </div>
          <Link to="/vendor/available">
            <Button variant="outline">View Projects</Button>
          </Link>
        </Card>
      )}
    </AppShell>
  );
}

/* ================= Guardian Dashboard ================= */

function GuardianDashboard() {
  const { data: requests = [] } = useRequests();
  const { data: users = [] } = useUsers();
  const { data: disputes = [] } = useDisputes();
  const { data: auditEvents = [] } = useAuditEvents();

  const pendingRegs = requests.filter((r) => r.status === 'pending').length;
  const verifiedResidents = users.filter((u) => u.role === 'resident' && u.verificationStatus === 'verified').length;
  const vendors = users.filter((u) => u.role === 'vendor').length;
  const openDisputes = disputes.filter((d) => d.status !== 'resolved').length;

  return (
    <AppShell title="Guardian Overview">
      <div className="mb-4"><DemoModeBanner /></div>
      <PageHeader
        eyebrow="Platform Admin / Guardian"
        title="Guardian Administration Dashboard"
        description="Verify registrations, manage blocks and households, route disputes, and inspect audit history. Guardians cannot release funds independently."
        actions={
          <Link to="/guardian/registrations">
            <Button>Review Registrations ({pendingRegs})</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Pending Registrations"
          value={pendingRegs}
          icon={<UserPlus className="w-5 h-5" />}
          tone="warning"
        />
        <StatCard
          label="Verified Residents"
          value={verifiedResidents}
          icon={<Users className="w-5 h-5" />}
          tone="emerald"
        />
        <StatCard
          label="Registered Vendors"
          value={vendors}
          icon={<Briefcase className="w-5 h-5" />}
          tone="info"
        />
        <StatCard
          label="Open Disputes"
          value={openDisputes}
          subtitle="Routed to Captains"
          icon={<AlertTriangle className="w-5 h-5" />}
          tone={openDisputes ? 'danger' : 'emerald'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-civic-text">Recent Audit Events</h2>
            <Link to="/guardian/audit" className="text-xs font-semibold text-civic-emerald hover:underline">
              View all →
            </Link>
          </div>
          <div className="space-y-2.5">
            {auditEvents.slice(0, 6).map((ev) => (
              <div
                key={ev.id}
                className="p-3 rounded-lg bg-civic-bg border border-civic-border flex items-start justify-between gap-2 text-xs"
              >
                <span className="text-civic-text">{ev.summary}</span>
                <StatusBadge status={ev.actorRole} />
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5 space-y-3">
          <h2 className="text-base font-bold text-civic-text">Quick Administration</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { to: '/guardian/registrations', label: 'Verify Accounts', icon: UserPlus },
              { to: '/guardian/households', label: 'Blocks & Households', icon: Building2 },
              { to: '/guardian/users', label: 'Roles & Assignments', icon: Users },
              { to: '/guardian/disputes', label: 'Dispute Routing', icon: AlertTriangle },
            ].map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="p-4 rounded-xl border border-civic-border bg-civic-bg/60 hover:bg-civic-soft flex items-center gap-3 text-sm font-semibold text-civic-text"
              >
                <Icon className="w-4 h-4 text-civic-emerald shrink-0" />
                <span>{label}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
