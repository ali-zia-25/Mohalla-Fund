import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Lock,
  Plus,
  Receipt,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  BidComparison,
  EvidenceGallery,
  LedgerTable,
  ProjectCard,
  UtilityChecklist,
} from '../components/shared/DomainCards';
import {
  ApprovalProgress,
  Button,
  Card,
  EmptyState,
  FieldLabel,
  FundingProgress,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
  StatCard,
  StatusBadge,
  Textarea,
} from '../components/ui';
import {
  useApprovals,
  useBids,
  useCurrentUser,
  useDisputes,
  useEvidence,
  useLedger,
  useMilestones,
  useMutations,
  usePolicy,
  useProjects,
  useUtilities,
} from '../hooks/useQueries';
import { computeProjectFinancials } from '../policies/governance';
import { canCaptainApproveForBlock } from '../policies/permissions';
import { bidSchema, pledgeSchema, receiptSchema } from '../schemas';
import { formatPkr } from '../utils/format';

/* ================= Projects List ================= */

export function ProjectsListPage() {
  const { data: projects = [], isLoading } = useProjects();
  const { data: ledger = [] } = useLedger();
  const { data: policy } = usePolicy();

  return (
    <AppShell
      title="Projects"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Projects' }]}
    >
      <PageHeader
        eyebrow="FR-08 · Approved Neighbourhood Projects"
        title="Community Projects"
        description="Every approved issue creates exactly one project. Bidding unlocks strictly at 70% receipt-confirmed funding."
      />

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : projects.length ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((p) => {
            const entries = ledger.filter((e) => e.projectId === p.id);
            const fin = computeProjectFinancials(p.fundingGoalPkr, p.approvedBudgetPkr, entries, policy);
            return <ProjectCard key={p.id} project={p} financials={fin} />;
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Building2 className="w-6 h-6" />}
          title="No approved projects yet"
          description="Projects are created automatically when two distinct-block Captains approve a confirmed issue."
        />
      )}
    </AppShell>
  );
}

/* ================= Project Detail Page ================= */

export function ProjectDetailPage() {
  const { id = '' } = useParams();
  const { data: user } = useCurrentUser();
  const { data: projects = [], isLoading } = useProjects();
  const { data: ledger = [] } = useLedger(id);
  const { data: bids = [] } = useBids(id);
  const { data: milestones = [] } = useMilestones(id);
  const { data: evidence = [] } = useEvidence();
  const { data: disputes = [] } = useDisputes(id);
  const { data: utilities = [] } = useUtilities(id);
  const { data: approvals = [] } = useApprovals('vendor_selection');
  const { data: policy } = usePolicy();
  const {
    recordPledge,
    submitBid,
    approveVendorSelection,
    startWork,
    markPrivacyReviewed,
  } = useMutations();

  const [rationaleMap, setRationaleMap] = useState<Record<string, string>>({});

  const project = projects.find((p) => p.id === id);
  const milestone = milestones[0];
  const projectEvidence = milestone ? evidence.filter((e) => e.milestoneId === milestone.id) : [];
  const openDisputes = disputes.filter((d) => d.status !== 'resolved');

  const pledgeForm = useForm({
    resolver: zodResolver(pledgeSchema),
    defaultValues: { amountPkr: '5000', anonymousPublic: false, acknowledgedSimulation: false },
  });

  const bidForm = useForm({
    resolver: zodResolver(bidSchema),
    defaultValues: { pricePkr: '', durationDays: '7', proposal: '', supportingNote: '' },
  });

  if (isLoading) {
    return (
      <AppShell title="Project Details">
        <LoadingSkeleton rows={4} />
      </AppShell>
    );
  }
  if (!project) {
    return (
      <AppShell title="Project Not Found">
        <EmptyState
          icon={<Building2 className="w-6 h-6" />}
          title="Project not found"
          description="This project ID does not exist in the current dataset."
          action={<Link to="/projects"><Button>Back to Projects</Button></Link>}
        />
      </AppShell>
    );
  }

  const fin = computeProjectFinancials(project.fundingGoalPkr, project.approvedBudgetPkr, ledger, policy);
  const capCheck = canCaptainApproveForBlock(user, project.blockId);

  return (
    <AppShell
      title={project.reference}
      breadcrumbs={[
        { label: 'Overview', to: '/app' },
        { label: 'Projects', to: '/projects' },
        { label: project.reference },
      ]}
    >
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-civic-emerald hover:text-civic-forest mb-4"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to projects
      </Link>

      <PageHeader
        eyebrow={`${project.reference} · Block ${project.blockId} · ${project.category}`}
        title={project.title}
        description={project.description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={project.status} />
            <Link to={`/transparency/projects/${project.id}`}>
              <Button variant="outline" size="sm">Public View</Button>
            </Link>
          </div>
        }
      />

      {openDisputes.length > 0 && (
        <div
          className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-3"
          role="alert"
        >
          <AlertTriangle className="w-5 h-5 text-civic-error shrink-0 mt-0.5" />
          <div>
            <strong>Release Actions Frozen — Open Dispute:</strong> {openDisputes.length} unresolved
            dispute(s) freeze release approvals and disbursements until a non-conflicted Captain
            records a documented resolution.
          </div>
        </div>
      )}

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard
          label="Funding Goal"
          value={formatPkr(fin.fundingGoalPkr)}
          subtitle={`Bidding gate (70%): ${formatPkr(fin.biddingThresholdPkr)}`}
          icon={<Building2 className="w-5 h-5" />}
          tone="forest"
          tabular
        />
        <StatCard
          label="Receipt-Confirmed"
          value={formatPkr(fin.receiptConfirmedPkr)}
          subtitle={`Citizen ${formatPkr(fin.sourceBreakdown.citizen)} · CSR ${formatPkr(fin.sourceBreakdown.csr)}`}
          icon={<CheckCircle2 className="w-5 h-5" />}
          tone="emerald"
          tabular
        />
        <StatCard
          label="Pledged Total"
          value={formatPkr(fin.pledgedPkr)}
          subtitle={`Outstanding unconfirmed: ${formatPkr(fin.outstandingPledgePkr)}`}
          icon={<Wallet className="w-5 h-5" />}
          tone="gold"
          tabular
        />
        <StatCard
          label="Recorded Available Balance"
          value={formatPkr(fin.availableBalancePkr)}
          subtitle={`Simulated disbursed: ${formatPkr(fin.disbursedPkr)} (not a bank)`}
          icon={<ShieldCheck className="w-5 h-5" />}
          tone="info"
          tabular
        />
      </div>

      <Card className="p-5 sm:p-6 mb-6">
        <FundingProgress
          goalPkr={fin.fundingGoalPkr}
          confirmedPkr={fin.receiptConfirmedPkr}
          pledgedPkr={fin.pledgedPkr}
          thresholdPercent={policy?.biddingThresholdPercent ?? 70}
        />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          {/* Open Wallet Ledger */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-civic-text">Append-Only Open Ledger</h2>
              {user?.role === 'captain' && (
                <Link to="/committee/ledger">
                  <Button variant="outline" size="sm">
                    <Receipt className="w-3.5 h-3.5" /> Record Simulated Receipt
                  </Button>
                </Link>
              )}
            </div>
            <LedgerTable entries={ledger} showPrivateRefs={user?.role === 'captain' || user?.role === 'guardian'} />
          </Card>

          {/* Bidding & Vendor Selection */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-civic-text">Vendor Bids & Selection</h2>
                <p className="text-xs text-civic-muted mt-0.5">
                  {fin.biddingEligible
                    ? 'Bidding unlocked (≥70% receipt-confirmed funding).'
                    : `Bidding locked until ${formatPkr(fin.biddingThresholdPkr)} receipt-confirmed. Pledges alone do not unlock bidding.`}
                </p>
              </div>
              {project.status === 'vendor_selected' &&
                (user?.role === 'captain' || user?.id === project.selectedVendorId) && (
                  <Button size="sm" onClick={() => startWork.mutate(project.id)}>
                    Start Work (In Progress)
                  </Button>
                )}
            </div>

            {project.selectionRationale && (
              <div className="p-3 rounded-lg bg-civic-soft border border-civic-emerald/25 text-xs text-civic-forest">
                <strong>Published Vendor Selection Rationale:</strong> {project.selectionRationale}
              </div>
            )}

            <BidComparison
              bids={bids}
              availableBalancePkr={fin.availableBalancePkr}
              renderActions={
                user?.role === 'captain' && project.status === 'bidding' && !project.selectedVendorId
                  ? (bid) => {
                      const bidApprovals = approvals.filter(
                        (a) => a.targetId === `${project.id}:${bid.id}`,
                      );
                      const already = bidApprovals.some((a) => a.captainId === user.id);
                      const unaffordable = bid.pricePkr > fin.availableBalancePkr;
                      return (
                        <div className="space-y-2 text-left min-w-[200px]">
                          <ApprovalProgress
                            current={bidApprovals.length}
                            required={policy?.requiredCaptainApprovals ?? 2}
                            label="Approvals"
                          />
                          {already ? (
                            <span className="text-[11px] text-civic-success font-medium">Approved by you</span>
                          ) : !capCheck.allowed ? (
                            <span className="text-[11px] text-civic-warning">{capCheck.reason}</span>
                          ) : unaffordable ? (
                            <span className="text-[11px] text-civic-error">Exceeds confirmed funds</span>
                          ) : (
                            <>
                              <Input
                                placeholder="Written rationale…"
                                value={rationaleMap[bid.id] || ''}
                                onChange={(e) =>
                                  setRationaleMap((m) => ({ ...m, [bid.id]: e.target.value }))
                                }
                              />
                              <Button
                                size="sm"
                                className="w-full"
                                disabled={
                                  !(rationaleMap[bid.id] || '').trim() ||
                                  approveVendorSelection.isPending
                                }
                                onClick={() =>
                                  approveVendorSelection.mutate({
                                    projectId: project.id,
                                    bidId: bid.id,
                                    rationale: rationaleMap[bid.id] || '',
                                  })
                                }
                              >
                                Approve Selection
                              </Button>
                            </>
                          )}
                        </div>
                      );
                    }
                  : undefined
              }
            />
          </Card>

          {/* Work Diary Evidence Preview */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-civic-text">Work Diary & Evidence</h2>
                <p className="text-xs text-civic-muted">
                  Single MVP milestone ·{' '}
                  {milestone ? milestone.status.replace(/_/g, ' ') : 'Pending setup'}
                </p>
              </div>
              {user?.role === 'vendor' && project.selectedVendorId === user.id && (
                <Link to="/vendor/work-diary">
                  <Button size="sm">Upload Evidence</Button>
                </Link>
              )}
              {user?.role === 'captain' && milestone && (
                <Link to="/committee/milestones">
                  <Button variant="outline" size="sm">Review & Release</Button>
                </Link>
              )}
            </div>
            <EvidenceGallery
              evidence={projectEvidence}
              onTogglePrivacy={
                user?.role === 'captain' || user?.role === 'guardian'
                  ? (evidenceId, reviewed) =>
                      markPrivacyReviewed.mutate({ evidenceId, reviewed })
                  : undefined
              }
            />
          </Card>

          {utilities.length > 0 && (
            <Card className="p-5 sm:p-6 space-y-3">
              <h2 className="text-base font-bold text-civic-text">
                Manual Utility Coordination (P1 Demo Preview)
              </h2>
              <UtilityChecklist checks={utilities} />
            </Card>
          )}
        </div>

        {/* Right Action Column */}
        <div className="lg:col-span-4 space-y-5">
          {/* Resident Pledge Form */}
          {user?.role === 'resident' && project.status !== 'completed' && (
            <Card className="p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-civic-emerald" />
                <h2 className="text-base font-bold text-civic-text">Make a Simulated Pledge</h2>
              </div>
              <p className="text-xs text-civic-muted">
                A pledge is <strong>not</strong> a confirmed receipt and does not increase collected
                funds or unlock bidding until a Captain records a matching simulated receipt.
              </p>
              <form
                onSubmit={pledgeForm.handleSubmit((vals) => {
                  recordPledge.mutate(
                    {
                      projectId: project.id,
                      amountPkr: Number(vals.amountPkr),
                      anonymousPublic: Boolean(vals.anonymousPublic),
                    },
                    { onSuccess: () => pledgeForm.reset() },
                  );
                })}
                className="space-y-3.5"
              >
                <div>
                  <FieldLabel htmlFor="pledge-amt" required>Pledge amount (PKR)</FieldLabel>
                  <Input
                    id="pledge-amt"
                    inputMode="numeric"
                    {...pledgeForm.register('amountPkr')}
                    placeholder="5000"
                  />
                  {pledgeForm.formState.errors.amountPkr && (
                    <p className="text-xs text-civic-error mt-1">
                      {pledgeForm.formState.errors.amountPkr.message}
                    </p>
                  )}
                </div>
                <label className="flex items-center gap-2 text-xs text-civic-text cursor-pointer">
                  <input
                    type="checkbox"
                    {...pledgeForm.register('anonymousPublic')}
                    className="rounded border-civic-border text-civic-emerald"
                  />
                  Display anonymously on public transparency ledger
                </label>
                <label className="flex items-start gap-2 text-xs text-civic-text cursor-pointer">
                  <input
                    type="checkbox"
                    {...pledgeForm.register('acknowledgedSimulation')}
                    className="rounded border-civic-border text-civic-emerald mt-0.5"
                  />
                  <span>
                    I understand this is a <strong>pledge-only simulation</strong> — no real payment,
                    card, JazzCash, or Easypaisa transfer occurs.
                  </span>
                </label>
                {pledgeForm.formState.errors.acknowledgedSimulation && (
                  <p className="text-xs text-civic-error">
                    {pledgeForm.formState.errors.acknowledgedSimulation.message}
                  </p>
                )}
                <Button type="submit" className="w-full" disabled={recordPledge.isPending}>
                  {recordPledge.isPending ? 'Recording…' : 'Record Simulated Pledge'}
                </Button>
              </form>
            </Card>
          )}

          {/* Vendor Bid Form */}
          {user?.role === 'vendor' && !project.selectedVendorId && (
            <Card className="p-5 space-y-4">
              <h2 className="text-base font-bold text-civic-text">Submit Vendor Bid</h2>
              {!fin.biddingEligible ? (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>
                    Bidding is locked below 70% confirmed funding ({formatPkr(fin.biddingThresholdPkr)}).
                    Currently {formatPkr(fin.receiptConfirmedPkr)} confirmed.
                  </span>
                </div>
              ) : (
                <form
                  onSubmit={bidForm.handleSubmit((vals) => {
                    submitBid.mutate(
                      {
                        projectId: project.id,
                        pricePkr: Number(vals.pricePkr),
                        durationDays: Number(vals.durationDays),
                        proposal: vals.proposal,
                        supportingNote: vals.supportingNote,
                      },
                      { onSuccess: () => bidForm.reset() },
                    );
                  })}
                  className="space-y-3"
                >
                  <div>
                    <FieldLabel htmlFor="bid-price" required>Proposed price (PKR)</FieldLabel>
                    <Input id="bid-price" inputMode="numeric" {...bidForm.register('pricePkr')} placeholder="48000" />
                    {bidForm.formState.errors.pricePkr && (
                      <p className="text-xs text-civic-error mt-1">{bidForm.formState.errors.pricePkr.message}</p>
                    )}
                  </div>
                  <div>
                    <FieldLabel htmlFor="bid-days" required>Estimated days</FieldLabel>
                    <Input id="bid-days" inputMode="numeric" {...bidForm.register('durationDays')} />
                  </div>
                  <div>
                    <FieldLabel htmlFor="bid-scope" required>Proposal scope</FieldLabel>
                    <Textarea id="bid-scope" rows={3} {...bidForm.register('proposal')} />
                    {bidForm.formState.errors.proposal && (
                      <p className="text-xs text-civic-error mt-1">{bidForm.formState.errors.proposal.message}</p>
                    )}
                  </div>
                  <Button type="submit" className="w-full" disabled={submitBid.isPending}>
                    {submitBid.isPending ? 'Submitting…' : 'Submit Bid'}
                  </Button>
                </form>
              )}
            </Card>
          )}

          {/* Quick Dispute Link */}
          {(user?.role === 'resident' || user?.role === 'vendor') && (
            <Card className="p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-civic-text">Concern About This Project?</h3>
              <p className="text-xs text-civic-muted">
                Filing a dispute immediately freezes release approvals until a non-conflicted
                committee decision resolves it.
              </p>
              <Link to="/disputes">
                <Button variant="outline" size="sm" className="w-full">
                  <AlertTriangle className="w-3.5 h-3.5 text-civic-warning" /> Report a Dispute
                </Button>
              </Link>
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}

/* ================= Resident My Contributions ================= */

export function MyContributionsPage() {
  const { data: user } = useCurrentUser();
  const { data: ledger = [], isLoading } = useLedger();
  const { data: projects = [] } = useProjects();

  const mine = ledger.filter((e) => e.donorUserId === user?.id || e.actorId === user?.id && e.entryType === 'pledge');
  const totalPledged = mine
    .filter((e) => e.entryType === 'pledge')
    .reduce((sum, e) => sum + e.amountPkr, 0);
  const totalConfirmed = mine
    .filter((e) => e.entryType === 'verified_receipt')
    .reduce((sum, e) => sum + e.amountPkr, 0);

  return (
    <AppShell
      title="My Contributions"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'My Contributions' }]}
    >
      <PageHeader
        eyebrow="FR-08 · Simulated Contribution History"
        title="My Pledges & Receipts"
        description="Pledges remain distinct from matched simulated receipts. No real payments are processed."
        actions={
          <Link to="/projects">
            <Button size="sm">
              <Plus className="w-4 h-4" /> Pledge to a Project
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
        <StatCard
          label="My Simulated Pledges"
          value={formatPkr(totalPledged)}
          icon={<Wallet className="w-5 h-5" />}
          tone="gold"
          tabular
        />
        <StatCard
          label="My Matched Simulated Receipts"
          value={formatPkr(totalConfirmed)}
          icon={<CheckCircle2 className="w-5 h-5" />}
          tone="emerald"
          tabular
        />
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : mine.length ? (
        <Card className="p-5">
          <LedgerTable entries={mine} showPrivateRefs />
        </Card>
      ) : (
        <EmptyState
          icon={<Wallet className="w-6 h-6" />}
          title="No simulated contributions yet"
          description={`Browse ${projects.length} approved project(s) to record a pledge.`}
          action={<Link to="/projects"><Button>Explore Projects</Button></Link>}
        />
      )}
    </AppShell>
  );
}

/* ================= Captain Ledger & Receipts Console ================= */

export function CaptainLedgerPage() {
  const { data: projects = [], isLoading } = useProjects();
  const { data: ledger = [] } = useLedger();
  const { data: policy } = usePolicy();
  const { recordReceipt, recordCorrection } = useMutations();

  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [corrOriginalId, setCorrOriginalId] = useState('');
  const [corrAmount, setCorrAmount] = useState('');
  const [corrDesc, setCorrDesc] = useState('');
  const [corrReason, setCorrReason] = useState('');

  const activeProject = projects.find((p) => p.id === selectedProjectId) ?? projects[0];
  const projectEntries = activeProject ? ledger.filter((e) => e.projectId === activeProject.id) : [];
  const unmatchedPledges = projectEntries.filter(
    (e) =>
      e.entryType === 'pledge' &&
      !projectEntries.some((r) => r.entryType === 'verified_receipt' && r.relatedEntryId === e.id),
  );
  const fin = activeProject
    ? computeProjectFinancials(
        activeProject.fundingGoalPkr,
        activeProject.approvedBudgetPkr,
        projectEntries,
        policy,
      )
    : null;

  const receiptForm = useForm({
    resolver: zodResolver(receiptSchema),
    defaultValues: {
      sourceType: 'citizen' as const,
      amountPkr: '5000',
      relatedPledgeId: '',
      privateReceiptRef: '',
      publicDescription: 'Simulated verified contribution receipt.',
      privateReceiptNote: '',
    },
  });

  return (
    <AppShell
      title="Ledger & Receipts"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Ledger & Receipts' }]}
    >
      <PageHeader
        eyebrow="FR-09 · Append-Only Financial Ledger"
        title="Contributions, Simulated Receipts & Corrections"
        description="Committed entries cannot be edited or deleted. Matched pledge + receipt count ONCE toward receipt-confirmed totals."
      />

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : !activeProject || !fin ? (
        <EmptyState
          icon={<Wallet className="w-6 h-6" />}
          title="No projects available"
          description="Approve a confirmed issue first to manage its project ledger."
        />
      ) : (
        <div className="space-y-5">
          <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <FieldLabel htmlFor="led-proj">Project</FieldLabel>
              <Select
                id="led-proj"
                className="min-w-[280px]"
                value={activeProject.id}
                onChange={(e) => setSelectedProjectId(e.target.value)}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.reference} — {p.title}
                  </option>
                ))}
              </Select>
            </div>
            <div className="text-xs text-civic-muted tabular-nums">
              Confirmed: <strong className="text-civic-emerald">{formatPkr(fin.receiptConfirmedPkr)}</strong> ·
              Available: <strong className="text-civic-forest">{formatPkr(fin.availableBalancePkr)}</strong>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Record Simulated Receipt */}
            <Card className="p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-bold text-civic-text">Record Simulated Receipt</h2>
              <form
                onSubmit={receiptForm.handleSubmit((vals) => {
                  recordReceipt.mutate(
                    {
                      projectId: activeProject.id,
                      sourceType: vals.sourceType,
                      amountPkr: Number(vals.amountPkr),
                      relatedPledgeId: vals.relatedPledgeId || null,
                      privateReceiptRef: vals.privateReceiptRef,
                      publicDescription: vals.publicDescription,
                      privateReceiptNote: vals.privateReceiptNote,
                    },
                    { onSuccess: () => receiptForm.reset() },
                  );
                })}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <FieldLabel htmlFor="rec-src">Funding source</FieldLabel>
                    <Select id="rec-src" {...receiptForm.register('sourceType')}>
                      <option value="citizen">Citizen</option>
                      <option value="csr">CSR (Manual Record)</option>
                    </Select>
                  </div>
                  <div>
                    <FieldLabel htmlFor="rec-amt" required>Amount (PKR)</FieldLabel>
                    <Input id="rec-amt" inputMode="numeric" {...receiptForm.register('amountPkr')} />
                  </div>
                </div>
                <div>
                  <FieldLabel htmlFor="rec-pledge" hint="Optional: link to avoid double-counting an existing pledge">
                    Match existing unconfirmed pledge
                  </FieldLabel>
                  <Select
                    id="rec-pledge"
                    {...receiptForm.register('relatedPledgeId')}
                    onChange={(e) => {
                      const val = e.target.value;
                      receiptForm.setValue('relatedPledgeId', val);
                      const p = unmatchedPledges.find((x) => x.id === val);
                      if (p) receiptForm.setValue('amountPkr', String(p.amountPkr));
                    }}
                  >
                    <option value="">Standalone receipt (no pledge link)</option>
                    {unmatchedPledges.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.id} — {formatPkr(p.amountPkr)} ({p.donorDisplayName || 'Resident'})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor="rec-ref" required>Private receipt reference (fictional)</FieldLabel>
                  <Input
                    id="rec-ref"
                    {...receiptForm.register('privateReceiptRef')}
                    placeholder="e.g. DEMO-RCPT-2026-099"
                  />
                  {receiptForm.formState.errors.privateReceiptRef && (
                    <p className="text-xs text-civic-error mt-1">
                      {receiptForm.formState.errors.privateReceiptRef.message}
                    </p>
                  )}
                </div>
                <div>
                  <FieldLabel htmlFor="rec-desc" required>Public-safe description</FieldLabel>
                  <Input id="rec-desc" {...receiptForm.register('publicDescription')} />
                </div>
                <Button type="submit" className="w-full" disabled={recordReceipt.isPending}>
                  {recordReceipt.isPending ? 'Recording…' : 'Commit Simulated Receipt'}
                </Button>
              </form>
            </Card>

            {/* Record Append-Only Correction */}
            <Card className="p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-bold text-civic-text">Append-Only Correction / Reversal</h2>
              <p className="text-xs text-civic-muted">
                Never delete or mutate existing entries. Record a signed integer adjustment
                referencing the original ledger entry ID.
              </p>
              <div className="space-y-3">
                <div>
                  <FieldLabel htmlFor="corr-entry">Original entry</FieldLabel>
                  <Select
                    id="corr-entry"
                    value={corrOriginalId}
                    onChange={(e) => setCorrOriginalId(e.target.value)}
                  >
                    <option value="">Select entry…</option>
                    {projectEntries.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.id} — {e.entryType} ({formatPkr(e.amountPkr)})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor="corr-amt" hint="Use negative integer to reverse, e.g. -500">
                    Signed adjustment (PKR)
                  </FieldLabel>
                  <Input
                    id="corr-amt"
                    value={corrAmount}
                    onChange={(e) => setCorrAmount(e.target.value)}
                    placeholder="-500"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="corr-desc">Public-safe correction description</FieldLabel>
                  <Input
                    id="corr-desc"
                    value={corrDesc}
                    onChange={(e) => setCorrDesc(e.target.value)}
                    placeholder="Adjustment for entry error"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="corr-reason">Audit reason (required)</FieldLabel>
                  <Textarea
                    id="corr-reason"
                    rows={2}
                    value={corrReason}
                    onChange={(e) => setCorrReason(e.target.value)}
                  />
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={!corrOriginalId || !corrAmount || !corrReason.trim() || recordCorrection.isPending}
                  onClick={() => {
                    const n = Number(corrAmount);
                    if (!Number.isSafeInteger(n) || n === 0) return;
                    recordCorrection.mutate(
                      {
                        projectId: activeProject.id,
                        originalEntryId: corrOriginalId,
                        amountPkr: n,
                        publicDescription: corrDesc || 'Ledger adjustment',
                        reason: corrReason,
                      },
                      {
                        onSuccess: () => {
                          setCorrAmount('');
                          setCorrDesc('');
                          setCorrReason('');
                        },
                      },
                    );
                  }}
                >
                  Append Correction Entry
                </Button>
              </div>
            </Card>
          </div>

          <Card className="p-5 sm:p-6 space-y-3">
            <h2 className="text-base font-bold text-civic-text">Full Project Ledger</h2>
            <LedgerTable entries={projectEntries} showPrivateRefs />
          </Card>
        </div>
      )}
    </AppShell>
  );
}
