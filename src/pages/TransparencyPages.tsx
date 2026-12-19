import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpenCheck,
  Building2,
  ClipboardList,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import {
  FundingSourcesChart,
  IssuesByBlockChart,
  IssuesByCategoryChart,
  IssueStatusChart,
} from '../components/charts/AnalyticsCharts';
import { AppShell, PublicShell } from '../components/layout/AppShell';
import {
  BidComparison,
  EvidenceGallery,
  IssueCard,
  LedgerTable,
  ProjectCard,
} from '../components/shared/DomainCards';
import {
  Button,
  Card,
  DemoModeBanner,
  EmptyState,
  ErrorState,
  FundingProgress,
  LoadingSkeleton,
  PageHeader,
  Select,
  StatCard,
  StatusBadge,
} from '../components/ui';
import { useCurrentUser, usePublicProject, useTransparency } from '../hooks/useQueries';
import { BLOCK_IDS, ISSUE_STATUSES, PROJECT_STATUSES } from '../types';
import { formatDate, formatPkr } from '../utils/format';

export function TransparencyPage() {
  const { data: user } = useCurrentUser();
  const { data: snapshot, isLoading, error, refetch } = useTransparency();
  const [tab, setTab] = useState<'register' | 'wallet' | 'diary'>('register');
  const [blockFilter, setBlockFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const filteredIssues = (snapshot?.issues ?? []).filter(
    (i) =>
      (blockFilter === 'All' || i.blockId === blockFilter) &&
      (statusFilter === 'All' || i.status === statusFilter),
  );
  const filteredProjects = (snapshot?.projects ?? []).filter(
    (p) =>
      (blockFilter === 'All' || p.blockId === blockFilter) &&
      (statusFilter === 'All' || p.status === statusFilter),
  );

  const body = (
    <div className={user ? '' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10'}>
      <DemoModeBanner />
      <div className="mt-4">
        <PageHeader
          eyebrow="FR-07 · Public Allowlisted Transparency"
          title="Model Town Open Transparency Portal"
          description="Accessible without login. Uses explicit public allowlists — private phone numbers, emails, household IDs, private receipt references, and unreviewed images are withheld."
        />
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error || !snapshot ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Unable to load transparency snapshot.'}
          onRetry={() => refetch()}
        />
      ) : (
        <div className="space-y-6">
          {/* Top KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Receipt-Confirmed (Simulated)"
              value={formatPkr(snapshot.totalConfirmedPkr)}
              subtitle={`Pledged total: ${formatPkr(snapshot.totalPledgedPkr)}`}
              icon={<Wallet className="w-5 h-5" />}
              tone="emerald"
              tabular
            />
            <StatCard
              label="Simulated Disbursements"
              value={formatPkr(snapshot.totalDisbursedPkr)}
              subtitle="Recorded balance — not a bank balance"
              icon={<ShieldCheck className="w-5 h-5" />}
              tone="info"
              tabular
            />
            <StatCard
              label="Open Register Issues"
              value={snapshot.issues.length}
              subtitle="Across fictional Blocks A–D"
              icon={<ClipboardList className="w-5 h-5" />}
              tone="forest"
            />
            <StatCard
              label="Projects Tracked"
              value={snapshot.projects.length}
              subtitle={`${snapshot.completedProjectCount} completed · ${snapshot.openDisputeCount} open dispute(s)`}
              icon={<Building2 className="w-5 h-5" />}
              tone="gold"
            />
          </div>

          {/* Pillar Tabs + Block Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex flex-wrap rounded-xl border border-civic-border bg-white p-1 gap-1">
              {([
                ['register', 'Open Register', ClipboardList],
                ['wallet', 'Open Wallet', Wallet],
                ['diary', 'Open Work Diary', BookOpenCheck],
              ] as const).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    tab === key
                      ? 'bg-civic-forest text-white shadow-sm'
                      : 'text-civic-muted hover:text-civic-text hover:bg-civic-bg'
                  }`}
                >
                  <Icon className="w-4 h-4" /> {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter public records by status"
                className="w-44 min-h-[36px] text-xs"
              >
                <option value="All">All Statuses</option>
                {(tab === 'register' ? ISSUE_STATUSES : PROJECT_STATUSES).map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                  </option>
                ))}
              </Select>
              {(['All', ...BLOCK_IDS] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBlockFilter(b)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    blockFilter === b
                      ? 'bg-civic-emerald text-white border-civic-emerald'
                      : 'bg-white text-civic-muted border-civic-border hover:border-civic-emerald/40'
                  }`}
                >
                  {b === 'All' ? 'All Blocks' : `Block ${b}`}
                </button>
              ))}
            </div>
          </div>

          {/* Tab 1: Open Register */}
          {tab === 'register' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <IssuesByCategoryChart issues={filteredIssues} />
                <IssuesByBlockChart issues={filteredIssues} />
                <IssueStatusChart issues={filteredIssues} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredIssues.map((issue) => (
                  <IssueCard key={issue.id} issue={issue} />
                ))}
              </div>
            </div>
          )}

          {/* Tab 2: Open Wallet */}
          {tab === 'wallet' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5">
                  <FundingSourcesChart projects={filteredProjects} />
                </div>
                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
                  {filteredProjects.map((project) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      financials={project.financials}
                      linkTo={`/transparency/projects/${project.id}`}
                    />
                  ))}
                </div>
              </div>

              <Card className="p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-civic-text">
                    Sanitized Public Ledger Entries
                  </h2>
                  <p className="text-xs text-civic-muted mt-0.5">
                    Private receipt references and donor contact info are stripped. Pledges never
                    count as confirmed receipts.
                  </p>
                </div>
                <LedgerTable
                  entries={filteredProjects.flatMap((p) => p.ledger)}
                  showPrivateRefs={false}
                />
              </Card>
            </div>
          )}

          {/* Tab 3: Open Work Diary */}
          {tab === 'diary' && (
            <div className="space-y-5">
              {filteredProjects.length ? (
                filteredProjects.map((project) => (
                  <Card key={project.id} className="p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <span className="font-mono text-xs font-semibold text-civic-emerald">
                          {project.reference} · Block {project.blockId}
                        </span>
                        <h2 className="text-lg font-bold text-civic-text mt-0.5">
                          {project.title}
                        </h2>
                        <p className="text-xs text-civic-muted mt-0.5">
                          Selected vendor:{' '}
                          <strong className="text-civic-text">
                            {project.selectedVendorPublicName || 'Not yet selected'}
                          </strong>
                          {project.milestoneStatus && ` · Milestone: ${project.milestoneStatus.replace(/_/g, ' ')}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={project.status} />
                        <Link to={`/transparency/projects/${project.id}`}>
                          <Button variant="outline" size="sm">Full Public Record</Button>
                        </Link>
                      </div>
                    </div>
                    {project.selectionRationale && (
                      <p className="text-xs bg-civic-bg border border-civic-border rounded-lg p-3 text-civic-text">
                        <strong>Published selection rationale:</strong> {project.selectionRationale}
                      </p>
                    )}
                    <EvidenceGallery evidence={project.evidence} />
                    <div>
                      <h3 className="text-sm font-bold text-civic-text mb-2">
                        Public Bid Comparison ({project.bids.length})
                      </h3>
                      <BidComparison bids={project.bids} />
                    </div>
                  </Card>
                ))
              ) : (
                <EmptyState
                  icon={<BookOpenCheck className="w-6 h-6" />}
                  title="No projects in this block"
                  description="Approved repair projects and their work diaries appear here."
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return user ? (
    <AppShell
      title="Transparency Portal"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Transparency' }]}
    >
      {body}
    </AppShell>
  ) : (
    <PublicShell>{body}</PublicShell>
  );
}

/* ================= Public Project Detail ================= */

export function PublicProjectDetailPage() {
  const { id = '' } = useParams();
  const { data: user } = useCurrentUser();
  const { data: project, isLoading, error } = usePublicProject(id);

  const body = (
    <div className={user ? '' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10'}>
      <Link
        to="/transparency"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-civic-emerald hover:text-civic-forest mb-4"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Transparency Portal
      </Link>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error || !project ? (
        <EmptyState
          icon={<Building2 className="w-6 h-6" />}
          title="Public project record not found"
          description="This project ID does not exist in the current demo dataset."
        />
      ) : (
        <div className="space-y-6">
          <PageHeader
            eyebrow={`${project.reference} · Block ${project.blockId} · ${project.category}`}
            title={project.title}
            description={project.description}
            actions={<StatusBadge status={project.status} />}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Funding Goal"
              value={formatPkr(project.financials.fundingGoalPkr)}
              icon={<Building2 className="w-5 h-5" />}
              tone="forest"
              tabular
            />
            <StatCard
              label="Receipt-Confirmed"
              value={formatPkr(project.financials.receiptConfirmedPkr)}
              subtitle={`${project.financials.percentFunded}% of goal`}
              icon={<Wallet className="w-5 h-5" />}
              tone="emerald"
              tabular
            />
            <StatCard
              label="Simulated Disbursed"
              value={formatPkr(project.financials.disbursedPkr)}
              icon={<ShieldCheck className="w-5 h-5" />}
              tone="info"
              tabular
            />
            <StatCard
              label="Recorded Balance"
              value={formatPkr(project.financials.availableBalancePkr)}
              subtitle="Not a bank balance"
              icon={<Wallet className="w-5 h-5" />}
              tone="gold"
              tabular
            />
          </div>

          <Card className="p-5 sm:p-6">
            <FundingProgress
              goalPkr={project.financials.fundingGoalPkr}
              confirmedPkr={project.financials.receiptConfirmedPkr}
              pledgedPkr={project.financials.pledgedPkr}
            />
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-civic-text">Sanitized Open Wallet Ledger</h2>
            <LedgerTable entries={project.ledger} showPrivateRefs={false} />
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-civic-text">Public Bid Comparison</h2>
              {project.selectedVendorPublicName && (
                <span className="text-xs font-semibold text-civic-success">
                  Selected: {project.selectedVendorPublicName}
                </span>
              )}
            </div>
            {project.selectionRationale && (
              <p className="text-xs bg-civic-soft p-3 rounded-lg border border-civic-emerald/20">
                <strong>Rationale:</strong> {project.selectionRationale}
              </p>
            )}
            <BidComparison bids={project.bids} />
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-civic-text">Open Work Diary Evidence</h2>
            <p className="text-xs text-civic-muted">
              Only privacy-reviewed images are displayed publicly. Unreviewed uploads are withheld.
            </p>
            <EvidenceGallery evidence={project.evidence} />
          </Card>

          {project.disputes.length > 0 && (
            <Card className="p-5 sm:p-6 space-y-3">
              <h2 className="text-base font-bold text-civic-text">Sanitized Dispute Status</h2>
              <div className="space-y-2">
                {project.disputes.map((d) => (
                  <div
                    key={d.id}
                    className="p-3 rounded-lg bg-civic-bg border border-civic-border flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-civic-text">{d.reference}</span> ·{' '}
                      <span className="capitalize">{d.category.replace(/_/g, ' ')}</span> ·{' '}
                      <span className="text-civic-muted">{formatDate(d.createdAt)}</span>
                      {d.resolutionNote && (
                        <p className="text-civic-text mt-1">Resolution: {d.resolutionNote}</p>
                      )}
                    </div>
                    <StatusBadge status={d.status} />
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );

  return user ? (
    <AppShell
      title={project?.reference || 'Public Project'}
      breadcrumbs={[
        { label: 'Transparency', to: '/transparency' },
        { label: project?.reference || 'Project' },
      ]}
    >
      {body}
    </AppShell>
  ) : (
    <PublicShell>{body}</PublicShell>
  );
}
