import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpenCheck, Briefcase, Gavel, Hammer, Lock } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  BidComparison,
  EvidenceGallery,
  ProjectCard,
} from '../components/shared/DomainCards';
import { FileUploader } from '../components/shared/FileUploader';
import {
  ApprovalProgress,
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '../components/ui';
import {
  useApprovals,
  useBids,
  useCurrentUser,
  useEvidence,
  useLedger,
  useMilestones,
  useMutations,
  usePolicy,
  useProjects,
} from '../hooks/useQueries';
import { computeProjectFinancials } from '../policies/governance';
import { canCaptainApproveForBlock } from '../policies/permissions';
import type { EvidenceType } from '../types';
import { formatDate, formatPkr } from '../utils/format';

/* ================= Vendor Available Projects ================= */

export function VendorAvailableProjectsPage() {
  const { data: projects = [], isLoading } = useProjects();
  const { data: ledger = [] } = useLedger();
  const { data: policy } = usePolicy();

  const openList = projects.filter((p) => !p.selectedVendorId && p.status !== 'completed');

  return (
    <AppShell
      title="Available Projects"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Available Projects' }]}
    >
      <PageHeader
        eyebrow="FR-10 · Funding-Gated Public Bidding"
        title="Available Projects for Bidding"
        description="Bidding unlocks strictly when receipt-confirmed funding reaches 70% of the funding goal. Pledges alone do not unlock bidding."
      />
      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : openList.length ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {openList.map((p) => {
            const entries = ledger.filter((e) => e.projectId === p.id);
            const fin = computeProjectFinancials(p.fundingGoalPkr, p.approvedBudgetPkr, entries, policy);
            return (
              <div key={p.id} className="space-y-2">
                <ProjectCard project={p} financials={fin} />
                {!fin.biddingEligible && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    Locked: {formatPkr(fin.receiptConfirmedPkr)} / {formatPkr(fin.biddingThresholdPkr)} confirmed
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Briefcase className="w-6 h-6" />}
          title="No open bidding opportunities"
          description="Approved projects awaiting vendor selection appear here."
        />
      )}
    </AppShell>
  );
}

/* ================= Vendor My Bids ================= */

export function VendorBidsPage() {
  const { data: user } = useCurrentUser();
  const { data: bids = [], isLoading } = useBids();
  const { data: projects = [] } = useProjects();

  const myBids = bids.filter((b) => b.vendorId === user?.id);

  return (
    <AppShell
      title="My Bids"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'My Bids' }]}
    >
      <PageHeader
        eyebrow="Vendor Procurement"
        title="My Submitted Bids"
        description="Track every quote and timeline proposal submitted across Model Town projects."
      />
      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : myBids.length ? (
        <div className="space-y-3">
          {myBids.map((bid) => {
            const proj = projects.find((p) => p.id === bid.projectId);
            return (
              <Card key={bid.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-civic-emerald">
                      {proj?.reference || bid.projectId}
                    </span>
                    <StatusBadge status={bid.status} />
                  </div>
                  <Link
                    to={`/projects/${bid.projectId}`}
                    className="block text-base font-bold text-civic-text hover:text-civic-emerald"
                  >
                    {proj?.title || 'Project'}
                  </Link>
                  <p className="text-xs text-civic-muted">{bid.proposal}</p>
                  <p className="text-[11px] text-civic-muted">Submitted {formatDate(bid.createdAt)}</p>
                </div>
                <div className="text-left sm:text-right shrink-0 space-y-0.5">
                  <p className="text-lg font-bold tabular-nums text-civic-forest">
                    {formatPkr(bid.pricePkr)}
                  </p>
                  <p className="text-xs text-civic-muted tabular-nums">{bid.durationDays} days</p>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Gavel className="w-6 h-6" />}
          title="No bids submitted yet"
          description="Open Available Projects to bid on projects that have reached 70% confirmed funding."
          action={<Link to="/vendor/available"><Button>Browse Available Projects</Button></Link>}
        />
      )}
    </AppShell>
  );
}

/* ================= Vendor Assigned Projects ================= */

export function VendorAssignedProjectsPage() {
  const { data: user } = useCurrentUser();
  const { data: projects = [], isLoading } = useProjects();
  const { data: ledger = [] } = useLedger();
  const { data: policy } = usePolicy();

  const assigned = projects.filter((p) => p.selectedVendorId === user?.id);

  return (
    <AppShell
      title="Assigned Projects"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Assigned Projects' }]}
    >
      <PageHeader
        eyebrow="Selected Vendor Assignments"
        title="My Assigned Projects"
        description="Only the selected vendor can upload before, during, and after work evidence."
      />
      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : assigned.length ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {assigned.map((p) => {
            const entries = ledger.filter((e) => e.projectId === p.id);
            const fin = computeProjectFinancials(p.fundingGoalPkr, p.approvedBudgetPkr, entries, policy);
            return <ProjectCard key={p.id} project={p} financials={fin} />;
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Hammer className="w-6 h-6" />}
          title="No assigned projects yet"
          description="Once two eligible Captains select your bid, the project appears here and unlocks the Work Diary."
        />
      )}
    </AppShell>
  );
}

/* ================= FR-12: Vendor Work Diary & Evidence Upload ================= */

export function VendorWorkDiaryPage() {
  const { data: user } = useCurrentUser();
  const { data: projects = [], isLoading } = useProjects();
  const { data: milestones = [] } = useMilestones();
  const { data: evidence = [] } = useEvidence();
  const { uploadEvidence } = useMutations();

  const assigned = projects.filter((p) => p.selectedVendorId === user?.id);
  const [selectedProjId, setSelectedProjId] = useState('');
  const [type, setType] = useState<EvidenceType>('before');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [captureDate, setCaptureDate] = useState('');
  const [captureLocation, setCaptureLocation] = useState('');

  const activeProject = assigned.find((p) => p.id === selectedProjId) ?? assigned[0];
  const milestone = activeProject ? milestones.find((m) => m.projectId === activeProject.id) : null;
  const projectEvidence = milestone ? evidence.filter((e) => e.milestoneId === milestone.id) : [];

  return (
    <AppShell
      title="Work Diary"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Work Diary' }]}
    >
      <PageHeader
        eyebrow="FR-12 · Open Work Diary Evidence Upload"
        title="Vendor Work Diary"
        description="Upload before, during, and after photos for your assigned single-milestone project. Never invent missing capture dates or locations."
      />
      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : !activeProject || !milestone ? (
        <EmptyState
          icon={<BookOpenCheck className="w-6 h-6" />}
          title="No assigned milestone available"
          description="You can upload work evidence only for a project where your bid was formally selected by two eligible Captains."
        />
      ) : (
        <div className="space-y-6">
          <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <FieldLabel htmlFor="wd-proj">Assigned project</FieldLabel>
              <Select
                id="wd-proj"
                value={activeProject.id}
                onChange={(e) => setSelectedProjId(e.target.value)}
                className="min-w-[260px]"
              >
                {assigned.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.reference} — {p.title}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span>Milestone:</span>
              <StatusBadge status={milestone.status} />
            </div>
          </Card>

          <EvidenceGallery evidence={projectEvidence} />

          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-civic-text">Upload Work Evidence Photo</h2>
            <p className="text-xs text-civic-muted">
              Rejected milestones allow resubmission without deleting prior review history. Uploaded
              photos are not proof of authenticity by themselves and require two Captain approvals.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <FieldLabel htmlFor="ev-type" required>Evidence stage</FieldLabel>
                <Select
                  id="ev-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as EvidenceType)}
                >
                  <option value="before">Before work</option>
                  <option value="during">During work</option>
                  <option value="after">After work</option>
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="ev-date" hint="Leave blank if unknown">
                  Capture date (optional)
                </FieldLabel>
                <Input
                  id="ev-date"
                  type="date"
                  value={captureDate}
                  onChange={(e) => setCaptureDate(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="ev-loc" hint="Leave blank if unknown">
                  Capture location note (optional)
                </FieldLabel>
                <Input
                  id="ev-loc"
                  value={captureLocation}
                  onChange={(e) => setCaptureLocation(e.target.value)}
                  placeholder="Missing metadata if blank"
                />
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="ev-desc" required>Work description</FieldLabel>
              <Textarea
                id="ev-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what this photograph documents…"
              />
            </div>
            <FileUploader
              label={`Upload ${type}-work photograph`}
              value={imageDataUrl}
              onChange={setImageDataUrl}
            />
            <Button
              disabled={!imageDataUrl || !description.trim() || uploadEvidence.isPending}
              onClick={() =>
                uploadEvidence.mutate(
                  {
                    milestoneId: milestone.id,
                    type,
                    imageDataUrl: imageDataUrl!,
                    description,
                    captureDate: captureDate || null,
                    captureLocation: captureLocation || null,
                  },
                  {
                    onSuccess: () => {
                      setImageDataUrl(null);
                      setDescription('');
                      setCaptureDate('');
                      setCaptureLocation('');
                    },
                  },
                )
              }
            >
              {uploadEvidence.isPending ? 'Uploading…' : `Submit ${type} Evidence`}
            </Button>
          </Card>
        </div>
      )}
    </AppShell>
  );
}

/* ================= FR-11: Captain Vendor Bids Comparison & Selection ================= */

export function CaptainBidsPage() {
  const { data: user } = useCurrentUser();
  const { data: projects = [], isLoading } = useProjects();
  const { data: bids = [] } = useBids();
  const { data: ledger = [] } = useLedger();
  const { data: approvals = [] } = useApprovals('vendor_selection');
  const { data: policy } = usePolicy();
  const { approveVendorSelection } = useMutations();
  const [rationales, setRationales] = useState<Record<string, string>>({});

  return (
    <AppShell
      title="Vendor Bids"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Vendor Bids' }]}
    >
      <PageHeader
        eyebrow="FR-11 · Two-Captain Vendor Selection"
        title="Compare Bids & Approve Selection"
        description="Selection requires written rationale, two eligible Captains from distinct blocks, and bid price within receipt-confirmed funds."
      />
      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <div className="space-y-5">
          {projects.map((project) => {
            const pBids = bids.filter((b) => b.projectId === project.id);
            const entries = ledger.filter((e) => e.projectId === project.id);
            const fin = computeProjectFinancials(
              project.fundingGoalPkr,
              project.approvedBudgetPkr,
              entries,
              policy,
            );
            const capCheck = canCaptainApproveForBlock(user, project.blockId);

            return (
              <Card key={project.id} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-civic-emerald">
                      {project.reference} · Block {project.blockId}
                    </span>
                    <Link
                      to={`/projects/${project.id}`}
                      className="block text-lg font-bold text-civic-text hover:text-civic-emerald"
                    >
                      {project.title}
                    </Link>
                    <p className="text-xs text-civic-muted tabular-nums">
                      Confirmed available: <strong>{formatPkr(fin.availableBalancePkr)}</strong> ·
                      Bidding threshold: {formatPkr(fin.biddingThresholdPkr)}
                    </p>
                  </div>
                  <StatusBadge status={project.status} />
                </div>

                {project.selectionRationale && (
                  <p className="text-xs bg-civic-soft p-3 rounded-lg border border-civic-emerald/25 text-civic-forest">
                    <strong>Selected rationale:</strong> {project.selectionRationale}
                  </p>
                )}

                <BidComparison
                  bids={pBids}
                  availableBalancePkr={fin.availableBalancePkr}
                  renderActions={
                    project.status === 'bidding' && !project.selectedVendorId
                      ? (bid) => {
                          const bidApps = approvals.filter(
                            (a) => a.targetId === `${project.id}:${bid.id}`,
                          );
                          const already = bidApps.some((a) => a.captainId === user?.id);
                          const unaffordable = bid.pricePkr > fin.availableBalancePkr;
                          return (
                            <div className="space-y-2 text-left min-w-[200px]">
                              <ApprovalProgress
                                current={bidApps.length}
                                required={policy?.requiredCaptainApprovals ?? 2}
                                label="Approvals"
                              />
                              {already ? (
                                <span className="text-[11px] text-civic-success font-medium">
                                  Approved by you
                                </span>
                              ) : !capCheck.allowed ? (
                                <span className="text-[11px] text-civic-warning">{capCheck.reason}</span>
                              ) : unaffordable ? (
                                <span className="text-[11px] text-civic-error">
                                  Unaffordable ({formatPkr(fin.availableBalancePkr)} available)
                                </span>
                              ) : (
                                <>
                                  <Input
                                    placeholder="Written selection rationale…"
                                    value={rationales[bid.id] || ''}
                                    onChange={(e) =>
                                      setRationales((m) => ({ ...m, [bid.id]: e.target.value }))
                                    }
                                  />
                                  <Button
                                    size="sm"
                                    className="w-full"
                                    disabled={
                                      !(rationales[bid.id] || '').trim() ||
                                      approveVendorSelection.isPending
                                    }
                                    onClick={() =>
                                      approveVendorSelection.mutate({
                                        projectId: project.id,
                                        bidId: bid.id,
                                        rationale: rationales[bid.id] || '',
                                      })
                                    }
                                  >
                                    Approve Vendor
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
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
