import React, { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  List,
  Map as MapIcon,
  MapPin,
  Plus,
  Search,
  Users,
  Vote,
} from 'lucide-react';
import { AppShell, PublicShell } from '../components/layout/AppShell';
import { IssueCard } from '../components/shared/DomainCards';
import {
  ActivityTimeline,
  ApprovalProgress,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  Select,
  SeverityBadge,
  StatusBadge,
} from '../components/ui';
import {
  useApprovals,
  useConfirmations,
  useCurrentUser,
  useDecisions,
  useIssues,
  useMutations,
  usePolicy,
  useProjects,
  useTransparency,
  useVotes,
} from '../hooks/useQueries';
import { canConfirmIssue, canVoteOnIssueFunding } from '../policies/permissions';
import { tallyAdvisoryVotes } from '../policies/governance';
import { useUiStore } from '../stores/uiStore';
import { BLOCK_IDS, ISSUE_CATEGORIES, ISSUE_STATUSES, SEVERITY_LEVELS } from '../types';
import { formatDate, formatPkr } from '../utils/format';

const LazyIssueMap = lazy(() => import('../components/maps/IssueMap'));

/* ================= Map & List Explorer ================= */

export function NeighbourhoodMapPage({ publicView = false }: { publicView?: boolean }) {
  const { data: privateIssues = [], isLoading: loadingPriv, error: errPriv, refetch: refPriv } = useIssues();
  const { data: snapshot, isLoading: loadingPub, error: errPub, refetch: refPub } = useTransparency();
  const { data: confirmations = [] } = useConfirmations();
  const { globalSearch, setGlobalSearch } = useUiStore();

  const [block, setBlock] = useState<string>('All');
  const [category, setCategory] = useState<string>('All');
  const [severity, setSeverity] = useState<string>('All');
  const [status, setStatus] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'both' | 'map' | 'list'>('both');

  const isLoading = publicView ? loadingPub : loadingPriv;
  const error = publicView ? errPub : errPriv;
  const issues = useMemo(
    () => (publicView ? snapshot?.issues ?? [] : privateIssues),
    [publicView, snapshot, privateIssues],
  );

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return issues.filter((i) => {
      if (block !== 'All' && i.blockId !== block) return false;
      if (category !== 'All' && i.category !== category) return false;
      if (severity !== 'All' && (i.officialSeverity || i.reportedSeverity) !== severity) return false;
      if (status !== 'All' && i.status !== status) return false;
      if (
        q &&
        !i.title.toLowerCase().includes(q) &&
        !i.reference.toLowerCase().includes(q) &&
        !i.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [issues, block, category, severity, status, globalSearch]);

  const content = (
    <div className={publicView ? 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10' : ''}>
      <PageHeader
        eyebrow={publicView ? 'Public Open Register · Privacy-Safe View' : 'FR-03 · Interactive Map'}
        title="Model Town Neighbourhood Map"
        description="Explore infrastructure issues across fictional Blocks A–D. Coordinates on public views are generalized."
        actions={
          !publicView ? (
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-civic-border bg-white p-0.5">
                {([
                  ['both', 'Split', MapIcon],
                  ['map', 'Map', MapIcon],
                  ['list', 'List', List],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                      viewMode === mode ? 'bg-civic-forest text-white' : 'text-civic-muted hover:text-civic-text'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <Link to="/report">
                <Button size="sm">
                  <Plus className="w-4 h-4" /> Report Issue
                </Button>
              </Link>
            </div>
          ) : undefined
        }
      />

      {/* Filters */}
      <Card className="p-4 mb-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-civic-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search title or ref…"
              aria-label="Filter issues by keyword"
              className="w-full min-h-[42px] pl-9 pr-3 text-sm bg-civic-bg border border-civic-border rounded-control focus:outline-none focus:border-civic-emerald focus:bg-white"
            />
          </div>
          <Select value={block} onChange={(e) => setBlock(e.target.value)} aria-label="Filter by block">
            <option value="All">All Blocks</option>
            {BLOCK_IDS.map((b) => (
              <option key={b} value={b}>Block {b}</option>
            ))}
          </Select>
          <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
            <option value="All">All Categories</option>
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
          <Select value={severity} onChange={(e) => setSeverity(e.target.value)} aria-label="Filter by severity">
            <option value="All">All Severities</option>
            {SEVERITY_LEVELS.map((sev) => (
              <option key={sev} value={sev}>{sev}</option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option value="All">All Statuses</option>
            {ISSUE_STATUSES.map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</option>
            ))}
          </Select>
        </div>
      </Card>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Unable to load issues.'}
          onRetry={() => (publicView ? refPub() : refPriv())}
        />
      ) : (
        <div className="space-y-6">
          {viewMode !== 'list' && (
            <Card className="p-4">
              <Suspense fallback={<LoadingSkeleton rows={2} />}>
                <LazyIssueMap
                  issues={filtered}
                  heightClass="h-[380px] sm:h-[440px]"
                  publicView={publicView}
                />
              </Suspense>
            </Card>
          )}

          {viewMode !== 'map' && (
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-civic-text">
                  Matching Issues ({filtered.length})
                </h2>
              </div>
              {filtered.length ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filtered.map((issue) => (
                    <IssueCard
                      key={issue.id}
                      issue={issue}
                      confirmationCount={
                        'confirmationCount' in issue
                          ? issue.confirmationCount
                          : confirmations.filter((c) => c.issueId === issue.id).length
                      }
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<MapPin className="w-6 h-6" />}
                  title="No matching issues"
                  description="Try clearing one of your block, category, status, or keyword filters."
                />
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );

  return publicView ? (
    <PublicShell>{content}</PublicShell>
  ) : (
    <AppShell title="Neighbourhood Map" breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Map' }]}>
      {content}
    </AppShell>
  );
}

/* ================= My Issues ================= */

export function MyIssuesPage() {
  const { data: user } = useCurrentUser();
  const { data: issues = [], isLoading } = useIssues();
  const { data: confirmations = [] } = useConfirmations();

  const mine = issues.filter((i) => i.reporterId === user?.id);

  return (
    <AppShell title="My Issues" breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'My Issues' }]}>
      <PageHeader
        eyebrow="Personal Submissions"
        title="My Reported Issues"
        description="Track confirmation progress, committee triage, and linked repair projects for your reports."
        actions={
          <Link to="/report">
            <Button size="sm">
              <Plus className="w-4 h-4" /> Report New Issue
            </Button>
          </Link>
        }
      />
      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : mine.length ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {mine.map((issue) => (
            <IssueCard
              key={issue.id}
              issue={issue}
              confirmationCount={confirmations.filter((c) => c.issueId === issue.id).length}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<MapPin className="w-6 h-6" />}
          title="No issues reported yet"
          description="When you submit a road, sewerage, water, gas, or streetlight issue, it will appear here."
          action={
            <Link to="/report">
              <Button>Report Your First Issue</Button>
            </Link>
          }
        />
      )}
    </AppShell>
  );
}

/* ================= Issue Details ================= */

export function IssueDetailsPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const { data: user } = useCurrentUser();
  const { data: issues = [], isLoading } = useIssues();
  const { data: confirmations = [] } = useConfirmations(id);
  const { data: decisions = [] } = useDecisions(id);
  const { data: votes = [] } = useVotes(id);
  const { data: approvals = [] } = useApprovals('issue_funding', id);
  const { data: projects = [] } = useProjects();
  const { data: policy } = usePolicy();
  const { data: snapshot } = useTransparency();
  const { confirmIssue } = useMutations();

  const rawIssue = issues.find((i) => i.id === id);
  const publicIssue = snapshot?.issues.find((i) => i.id === id);
  const issue = user ? rawIssue : publicIssue;

  const confirmCount = user
    ? confirmations.length
    : publicIssue?.confirmationCount ?? 0;
  const required = policy?.confirmationsRequired ?? 5;
  const linkedProject = rawIssue?.linkedProjectId
    ? projects.find((p) => p.id === rawIssue.linkedProjectId)
    : null;
  const tally = tallyAdvisoryVotes(votes, policy);

  const confirmEligibility = rawIssue
    ? canConfirmIssue(user, rawIssue)
    : { allowed: false, reason: 'Sign in as a verified resident to confirm.' };
  const voteEligibility = rawIssue
    ? canVoteOnIssueFunding(user, rawIssue)
    : { allowed: false, reason: 'Sign in as a verified resident from another block to vote.' };

  const alreadyConfirmedByHousehold = Boolean(
    user?.householdId && confirmations.some((c) => c.householdId === user.householdId),
  );

  const content = isLoading ? (
    <LoadingSkeleton rows={4} />
  ) : !issue ? (
    <EmptyState
      icon={<AlertTriangle className="w-6 h-6" />}
      title="Issue not found"
      description="This issue reference may not exist or the demo state may have been reset."
      action={
        <Link to={user ? '/map' : '/explore'}>
          <Button>Back to Issues</Button>
        </Link>
      }
    />
  ) : (
    <div className={user ? '' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8'}>
      <Link
        to={user ? '/map' : '/explore'}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-civic-emerald hover:text-civic-forest mb-4"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to neighbourhood issues
      </Link>

      {(location.state as { newlyCreated?: boolean } | null)?.newlyCreated && (
        <div
          className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-2.5"
          role="status"
        >
          <CheckCircle2 className="w-5 h-5 text-civic-success shrink-0" />
          <span>
            Issue <strong>{issue.reference}</strong> has been created, pinned to the map, and added
            to the committee review queue.
          </span>
        </div>
      )}

      <PageHeader
        eyebrow={`${issue.reference} · ${issue.category} · Block ${issue.blockId}`}
        title={issue.title}
        description={`Reported ${formatDate(issue.createdAt)} · Fictional Model Town`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={issue.status} />
            <SeverityBadge severity={issue.reportedSeverity} labelPrefix="Reported" />
            <SeverityBadge severity={issue.officialSeverity} labelPrefix="Official" />
          </div>
        }
      />

      {(issue.reportedSeverity === 'Safety-Critical' || issue.officialSeverity === 'Safety-Critical') && (
        <div
          className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-3"
          role="alert"
        >
          <AlertTriangle className="w-5 h-5 text-civic-error shrink-0 mt-0.5" />
          <div>
            <strong>Safety-Critical Notice:</strong> Mohalla Fund is not an emergency service. For
            immediate danger, contact local emergency or utility services. A safety exception allows
            urgent review only — never automatic funding approval.
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-civic-text">Issue Summary</h2>
            <p className="text-sm text-civic-text leading-relaxed">{issue.description}</p>
            {rawIssue?.imageDataUrl && user && (
              <div className="space-y-1.5">
                <img
                  src={rawIssue.imageDataUrl}
                  alt="Issue photograph uploaded in demo"
                  className="w-full max-h-80 object-cover rounded-xl border border-civic-border"
                />
                <p className="text-[11px] text-civic-muted">
                  Visible only to signed-in workspace users until privacy review is completed.
                </p>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-3 border-t border-civic-border text-xs">
              <div>
                <span className="text-civic-muted block">Estimated Budget</span>
                <span className="font-semibold text-civic-text tabular-nums mt-0.5 block">
                  {issue.estimatedBudgetPkr ? formatPkr(issue.estimatedBudgetPkr) : 'Not estimated'}
                </span>
              </div>
              <div>
                <span className="text-civic-muted block">Safety Exception</span>
                <span className="font-semibold text-civic-text mt-0.5 block">
                  {issue.safetyExceptionRecorded ? 'Recorded (Under Review)' : 'None'}
                </span>
              </div>
              <div>
                <span className="text-civic-muted block">Block</span>
                <span className="font-semibold text-civic-text mt-0.5 block">
                  Block {issue.blockId}
                </span>
              </div>
            </div>
          </Card>

          {/* Linked Project */}
          {linkedProject && (
            <Card className="p-5 bg-civic-soft/60 border-civic-emerald/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-civic-emerald">
                  Approved Issue → Project Created
                </p>
                <h3 className="text-base font-bold text-civic-forest mt-0.5">
                  {linkedProject.reference}: {linkedProject.title}
                </h3>
                <p className="text-xs text-civic-muted mt-0.5">
                  Funding Goal: {formatPkr(linkedProject.fundingGoalPkr)} · Status:{' '}
                  {linkedProject.status.replace(/_/g, ' ')}
                </p>
              </div>
              <Link to={user ? `/projects/${linkedProject.id}` : `/transparency/projects/${linkedProject.id}`}>
                <Button size="sm">Open Project</Button>
              </Link>
            </Card>
          )}

          {/* Decision History Timeline */}
          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-civic-text">Decision History</h2>
            <ActivityTimeline
              items={(user ? decisions : publicIssue?.decisionSummaries.map((d, i) => ({ ...d, id: `pd-${i}` })) ?? []).map((d) => ({
                id: d.id,
                title: d.action.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
                subtitle: d.reason,
                timestamp: d.createdAt,
              }))}
            />
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Household Confirmations Card */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-civic-emerald" />
                <h2 className="text-base font-bold text-civic-text">Household Confirmation</h2>
              </div>
              <span className="text-xs font-bold tabular-nums text-civic-emerald">
                {confirmCount}/{required}
              </span>
            </div>
            <p className="text-xs text-civic-muted">
              {confirmCount} of {required} independent households in Block {issue.blockId} have
              confirmed this issue. Confirmations unlock committee review eligibility — they are not
              funding votes or proof of authenticity.
            </p>
            <div className="h-2.5 rounded-full bg-civic-bg border border-civic-border overflow-hidden">
              <div
                className="h-full bg-civic-emerald transition-all"
                style={{ width: `${Math.min(100, Math.round((confirmCount * 100) / required))}%` }}
              />
            </div>
            {user && rawIssue && (rawIssue.status === 'reported' || rawIssue.status === 'confirmed') && (
              alreadyConfirmedByHousehold ? (
                <p className="text-xs font-medium text-civic-success bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                  Your household has already confirmed this issue.
                </p>
              ) : confirmEligibility.allowed ? (
                <Button
                  className="w-full"
                  disabled={confirmIssue.isPending}
                  onClick={() => confirmIssue.mutate(rawIssue.id)}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {confirmIssue.isPending ? 'Recording…' : 'Confirm as Independent Household'}
                </Button>
              ) : (
                <p className="text-xs text-civic-muted bg-civic-bg border border-civic-border rounded-lg p-3">
                  {confirmEligibility.reason}
                </p>
              )
            )}
          </Card>

          {/* Governance & Voting Summary */}
          {user && rawIssue && (
            <Card className="p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Vote className="w-4 h-4 text-civic-emerald" />
                <h2 className="text-base font-bold text-civic-text">Cross-Block Funding Status</h2>
              </div>
              <div className="flex items-center justify-between text-xs bg-civic-bg p-3 rounded-lg border border-civic-border">
                <span>Advisory Resident Ballots</span>
                <span className="font-semibold tabular-nums">
                  {tally.yes} Yes / {tally.no} No
                </span>
              </div>
              <ApprovalProgress
                current={approvals.length}
                required={policy?.requiredCaptainApprovals ?? 2}
                label="Captain Funding Approvals"
              />
              {!voteEligibility.allowed && user.role === 'resident' && user.blockId === rawIssue.blockId && (
                <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">
                  You can confirm issues in your own block, but you cannot vote on funding decisions
                  that primarily benefit your block.
                </p>
              )}
              <Link to="/voting">
                <Button variant="outline" size="sm" className="w-full mt-1">
                  Open Community Voting & Approvals
                </Button>
              </Link>
            </Card>
          )}

          {/* Location Map */}
          <Card className="p-5 space-y-3">
            <h2 className="text-base font-bold text-civic-text">Approximate Location</h2>
            <Suspense fallback={<LoadingSkeleton rows={1} />}>
              <LazyIssueMap
                issues={[issue]}
                selectedPosition={[issue.lat, issue.lng]}
                heightClass="h-[240px]"
                publicView={!user}
              />
            </Suspense>
          </Card>
        </div>
      </div>
    </div>
  );

  return user ? (
    <AppShell
      title={issue?.reference || 'Issue Details'}
      breadcrumbs={[
        { label: 'Overview', to: '/app' },
        { label: 'Issues', to: '/map' },
        { label: issue?.reference || 'Details' },
      ]}
    >
      {content}
    </AppShell>
  ) : (
    <PublicShell>{content}</PublicShell>
  );
}
