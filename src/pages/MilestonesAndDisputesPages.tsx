import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  Lock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { EvidenceGallery } from '../components/shared/DomainCards';
import {
  ApprovalProgress,
  Button,
  Card,
  ConfirmDialog,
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
  useCurrentUser,
  useDisputes,
  useEvidence,
  useLedger,
  useMilestones,
  useMutations,
  usePolicy,
  useProjects,
} from '../hooks/useQueries';
import { computeProjectFinancials } from '../policies/governance';
import { canCaptainApproveForBlock } from '../policies/permissions';
import { disputeSchema } from '../schemas';
import { DISPUTE_CATEGORY_LABELS, formatDateTime, formatPkr } from '../utils/format';

/* ================= FR-12 & FR-13: Evidence Review, Release Approval & Simulated Settlement ================= */

export function MilestonesAndReleasePage({ mode = 'milestones' }: { mode?: 'evidence' | 'milestones' }) {
  const { data: user } = useCurrentUser();
  const { data: projects = [], isLoading } = useProjects();
  const { data: milestones = [] } = useMilestones();
  const { data: evidence = [] } = useEvidence();
  const { data: ledger = [] } = useLedger();
  const { data: disputes = [] } = useDisputes();
  const { data: evApprovals = [] } = useApprovals('evidence_review');
  const { data: relApprovals = [] } = useApprovals('release_approval');
  const { data: policy } = usePolicy();
  const {
    reviewEvidence,
    markPrivacyReviewed,
    approveRelease,
    recordDisbursement,
    completeProject,
  } = useMutations();

  const [reviewReasons, setReviewReasons] = useState<Record<string, string>>({});
  const [disbDialog, setDisbDialog] = useState<{
    milestoneId: string;
    projectName: string;
    amountPkr: number;
    availableBalancePkr: number;
    approvalCount: number;
  } | null>(null);
  const [disbRef, setDisbRef] = useState('');
  const [disbNote, setDisbNote] = useState('');

  const pageTitle = mode === 'evidence' ? 'Work Evidence Review' : 'Milestone Approvals & Settlement';

  return (
    <AppShell
      title={pageTitle}
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: pageTitle }]}
    >
      <PageHeader
        eyebrow={mode === 'evidence' ? 'FR-12 · Evidence Review' : 'FR-13 · Separate Release & Simulated Settlement'}
        title={pageTitle}
        description="Evidence approval, release approval, simulated disbursement, and project completion are strictly separate steps. No real money transfer occurs."
      />

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : projects.length ? (
        <div className="space-y-6">
          {projects.map((project) => {
            const milestone = milestones.find((m) => m.projectId === project.id);
            if (!milestone) return null;
            const msEv = evidence.filter((e) => e.milestoneId === milestone.id);
            const types = new Set(msEv.map((e) => e.type));
            const allThreePresent = types.has('before') && types.has('during') && types.has('after');
            const openDisputes = disputes.filter(
              (d) => d.projectId === project.id && d.status !== 'resolved',
            );
            const pEntries = ledger.filter((e) => e.projectId === project.id);
            const fin = computeProjectFinancials(
              project.fundingGoalPkr,
              project.approvedBudgetPkr,
              pEntries,
              policy,
            );
            const evApps = evApprovals.filter(
              (a) => a.targetId === milestone.id && a.decision === 'approve',
            );
            const relApps = relApprovals.filter(
              (a) => a.targetId === milestone.id && a.decision === 'approve',
            );
            const capCheck = canCaptainApproveForBlock(user, project.blockId);
            const reason = reviewReasons[milestone.id] || '';
            const requiredApps = policy?.requiredCaptainApprovals ?? 2;

            return (
              <Card key={project.id} className="p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-civic-border pb-4">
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
                    <p className="text-xs text-civic-muted mt-0.5 tabular-nums">
                      Milestone amount: <strong>{formatPkr(milestone.amountPkr)}</strong> ·
                      Available recorded balance: <strong>{formatPkr(fin.availableBalancePkr)}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={project.status} />
                    <StatusBadge status={milestone.status} />
                  </div>
                </div>

                {openDisputes.length > 0 && (
                  <div
                    className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 flex items-center gap-2"
                    role="alert"
                  >
                    <AlertTriangle className="w-4 h-4 text-civic-error shrink-0" />
                    <span>
                      <strong>Dispute Freeze:</strong> {openDisputes.length} open dispute(s) block
                      release approvals and disbursements on this project.
                    </span>
                  </div>
                )}

                {!allThreePresent && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      Missing evidence warning: before, during, and after photos are all required
                      before Captains can approve evidence.
                    </span>
                  </div>
                )}

                <EvidenceGallery
                  evidence={msEv}
                  onTogglePrivacy={
                    user?.role === 'captain' || user?.role === 'guardian'
                      ? (evidenceId, reviewed) =>
                          markPrivacyReviewed.mutate({ evidenceId, reviewed })
                      : undefined
                  }
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <ApprovalProgress
                    current={evApps.length}
                    required={requiredApps}
                    label="Step 1 · Evidence Review Approvals"
                  />
                  <ApprovalProgress
                    current={relApps.length}
                    required={requiredApps}
                    label="Step 2 · Release Approvals"
                  />
                </div>

                {user?.role === 'captain' && project.status !== 'completed' && (
                  <div className="pt-3 border-t border-civic-border space-y-3">
                    {!capCheck.allowed ? (
                      <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-center gap-2">
                        <Lock className="w-4 h-4 shrink-0" />
                        {capCheck.reason}
                      </p>
                    ) : (
                      <>
                        <div>
                          <FieldLabel htmlFor={`rev-${milestone.id}`} required>
                            Captain review / approval reason
                          </FieldLabel>
                          <Input
                            id={`rev-${milestone.id}`}
                            value={reason}
                            onChange={(e) =>
                              setReviewReasons((p) => ({ ...p, [milestone.id]: e.target.value }))
                            }
                            placeholder="Document findings for audit history…"
                          />
                        </div>
                        <div className="flex flex-wrap gap-2.5">
                          {/* Step 1: Evidence Approval / Rejection */}
                          {milestone.status !== 'evidence_approved' &&
                            milestone.status !== 'release_approved' &&
                            milestone.status !== 'settled' && (
                              <>
                                <Button
                                  size="sm"
                                  disabled={
                                    !allThreePresent ||
                                    !reason.trim() ||
                                    reviewEvidence.isPending
                                  }
                                  onClick={() =>
                                    reviewEvidence.mutate({
                                      milestoneId: milestone.id,
                                      decision: 'approve',
                                      reason,
                                    })
                                  }
                                >
                                  <CheckCircle2 className="w-4 h-4" /> Approve Evidence
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  disabled={!reason.trim() || reviewEvidence.isPending}
                                  onClick={() =>
                                    reviewEvidence.mutate({
                                      milestoneId: milestone.id,
                                      decision: 'reject',
                                      reason,
                                    })
                                  }
                                >
                                  <XCircle className="w-4 h-4" /> Reject Evidence
                                </Button>
                              </>
                            )}

                          {/* Step 2: Separate Release Approval */}
                          {milestone.status === 'evidence_approved' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={
                                !reason.trim() ||
                                openDisputes.length > 0 ||
                                approveRelease.isPending
                              }
                              onClick={() =>
                                approveRelease.mutate({ milestoneId: milestone.id, reason })
                              }
                            >
                              <ShieldCheck className="w-4 h-4" /> Approve Milestone Release
                            </Button>
                          )}

                          {/* Step 3: Separate Simulated Disbursement */}
                          {milestone.status === 'release_approved' && (
                            <Button
                              size="sm"
                              variant="gold"
                              disabled={openDisputes.length > 0}
                              onClick={() => {
                                setDisbRef(`DEMO-DISB-${Date.now().toString().slice(-6)}`);
                                setDisbNote('');
                                setDisbDialog({
                                  milestoneId: milestone.id,
                                  projectName: project.title,
                                  amountPkr: milestone.amountPkr,
                                  availableBalancePkr: fin.availableBalancePkr,
                                  approvalCount: relApps.length,
                                });
                              }}
                            >
                              Record Simulated Disbursement
                            </Button>
                          )}

                          {/* Step 4: Project Completion */}
                          {milestone.status === 'settled' && (
                            <Button
                              size="sm"
                              disabled={openDisputes.length > 0 || completeProject.isPending}
                              onClick={() => completeProject.mutate(project.id)}
                            >
                              <CheckCircle2 className="w-4 h-4" /> Mark Project Completed
                            </Button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {project.status === 'completed' && (
                  <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-civic-info shrink-0" />
                    <span>
                      <strong>Completed:</strong> Milestone settled on{' '}
                      {formatDateTime(project.completedAt)}. Remaining recorded balance:{' '}
                      <strong className="tabular-nums">{formatPkr(fin.availableBalancePkr)}</strong>.
                    </span>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<BookOpenCheck className="w-6 h-6" />}
          title="No milestones yet"
          description="Approved projects automatically initialize their MVP milestone here."
        />
      )}

      {/* Simulated Disbursement Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(disbDialog)}
        title="Confirm Simulated Disbursement"
        description="This records a simulated settlement entry in the append-only ledger. No real bank transfer or payment occurs."
        confirmLabel="Record Simulated Disbursement"
        busy={recordDisbursement.isPending}
        onCancel={() => setDisbDialog(null)}
        onConfirm={() => {
          if (!disbDialog || !disbRef.trim()) return;
          recordDisbursement.mutate(
            {
              milestoneId: disbDialog.milestoneId,
              reference: disbRef.trim(),
              note: disbNote.trim(),
              idempotencyKey: `disb-${disbDialog.milestoneId}`,
            },
            { onSuccess: () => setDisbDialog(null) },
          );
        }}
      >
        {disbDialog && (
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-lg bg-civic-bg border border-civic-border space-y-1">
              <div><strong>Project:</strong> {disbDialog.projectName}</div>
              <div className="tabular-nums"><strong>Milestone Amount:</strong> {formatPkr(disbDialog.amountPkr)}</div>
              <div className="tabular-nums"><strong>Recorded Available Balance:</strong> {formatPkr(disbDialog.availableBalancePkr)}</div>
              <div><strong>Release Approvals:</strong> {disbDialog.approvalCount}/{policy?.requiredCaptainApprovals ?? 2}</div>
            </div>
            <div>
              <FieldLabel htmlFor="disb-ref" required>Fictional settlement reference</FieldLabel>
              <Input id="disb-ref" value={disbRef} onChange={(e) => setDisbRef(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="disb-note">Optional note</FieldLabel>
              <Textarea id="disb-note" rows={2} value={disbNote} onChange={(e) => setDisbNote(e.target.value)} />
            </div>
          </div>
        )}
      </ConfirmDialog>
    </AppShell>
  );
}

/* ================= FR-14: Dispute Management ================= */

export function DisputesPage() {
  const { data: user } = useCurrentUser();
  const { data: projects = [] } = useProjects();
  const { data: disputes = [], isLoading } = useDisputes();
  const { submitDispute, resolveDispute, routeDispute } = useMutations();
  const [notes, setNotes] = useState<Record<string, string>>({});

  const form = useForm({
    resolver: zodResolver(disputeSchema),
    defaultValues: {
      projectId: projects[0]?.id || '',
      category: 'incomplete_work' as const,
      reason: '',
      description: '',
      supportingNote: '',
    },
  });

  const canSubmit = user?.role === 'resident' || user?.role === 'vendor';

  return (
    <AppShell
      title="Disputes"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Disputes' }]}
    >
      <PageHeader
        eyebrow="FR-14 · Immediate Release Freeze Protection"
        title="Dispute Management"
        description="Open disputes immediately freeze release approvals and disbursements while preserving the project's prior workflow state."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {canSubmit && (
          <Card className="p-5 sm:p-6 xl:col-span-5 h-fit space-y-4">
            <h2 className="text-base font-bold text-civic-text">Submit a Dispute</h2>
            <form
              onSubmit={form.handleSubmit((vals) => {
                submitDispute.mutate(
                  {
                    projectId: vals.projectId || projects[0]?.id || '',
                    category: vals.category,
                    reason: vals.reason,
                    description: vals.description,
                    supportingNote: vals.supportingNote,
                  },
                  { onSuccess: () => form.reset() },
                );
              })}
              className="space-y-3.5"
            >
              <div>
                <FieldLabel htmlFor="dsp-proj" required>Project</FieldLabel>
                <Select id="dsp-proj" {...form.register('projectId')}>
                  <option value="">Select project…</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.reference} — {p.title}
                    </option>
                  ))}
                </Select>
                {form.formState.errors.projectId && (
                  <p className="text-xs text-civic-error mt-1">{form.formState.errors.projectId.message}</p>
                )}
              </div>
              <div>
                <FieldLabel htmlFor="dsp-cat" required>Dispute category</FieldLabel>
                <Select id="dsp-cat" {...form.register('category')}>
                  {Object.entries(DISPUTE_CATEGORY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="dsp-reason" required>Short reason</FieldLabel>
                <Input id="dsp-reason" {...form.register('reason')} placeholder="e.g. Work paused incomplete" />
              </div>
              <div>
                <FieldLabel htmlFor="dsp-desc" required>Description</FieldLabel>
                <Textarea id="dsp-desc" rows={3} {...form.register('description')} />
                {form.formState.errors.description && (
                  <p className="text-xs text-civic-error mt-1">{form.formState.errors.description.message}</p>
                )}
              </div>
              <Button type="submit" variant="danger" className="w-full" disabled={submitDispute.isPending || !projects.length}>
                <AlertTriangle className="w-4 h-4" />
                {submitDispute.isPending ? 'Submitting…' : 'File Dispute & Freeze Releases'}
              </Button>
            </form>
          </Card>
        )}

        <div className={canSubmit ? 'xl:col-span-7 space-y-4' : 'xl:col-span-12 space-y-4'}>
          <h2 className="text-base font-bold text-civic-text">
            Recorded Disputes ({disputes.length})
          </h2>
          {isLoading ? (
            <LoadingSkeleton rows={2} />
          ) : disputes.length ? (
            disputes.map((d) => {
              const proj = projects.find((p) => p.id === d.projectId);
              const capCheck = proj ? canCaptainApproveForBlock(user, proj.blockId) : { allowed: false, reason: '' };
              const note = notes[d.id] || '';
              return (
                <Card key={d.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-civic-error">
                        {d.reference}
                      </span>
                      <span className="text-xs text-civic-muted">
                        {proj?.reference || d.projectId} · {DISPUTE_CATEGORY_LABELS[d.category]}
                      </span>
                    </div>
                    <StatusBadge status={d.status} />
                  </div>
                  <h3 className="text-sm font-bold text-civic-text">{d.reason}</h3>
                  <p className="text-xs text-civic-muted">{d.description}</p>
                  {d.routedNote && (
                    <p className="text-xs bg-civic-bg border border-civic-border rounded p-2">
                      <strong>Guardian routing note:</strong> {d.routedNote}
                    </p>
                  )}
                  {d.resolutionNote && (
                    <p className="text-xs bg-emerald-50 border border-emerald-200 rounded p-2 text-emerald-900">
                      <strong>Resolved:</strong> {d.resolutionNote}
                    </p>
                  )}

                  {d.status !== 'resolved' && user?.role === 'guardian' && (
                    <div className="pt-2 border-t border-civic-border space-y-2">
                      <Input
                        placeholder="Guardian routing note (does not resolve or override releases)…"
                        value={note}
                        onChange={(e) => setNotes((p) => ({ ...p, [d.id]: e.target.value }))}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={routeDispute.isPending}
                        onClick={() => routeDispute.mutate({ disputeId: d.id, note })}
                      >
                        Route to Non-Conflicted Captains
                      </Button>
                    </div>
                  )}

                  {d.status !== 'resolved' && user?.role === 'captain' && (
                    <div className="pt-2 border-t border-civic-border space-y-2">
                      {!capCheck.allowed ? (
                        <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded p-2">
                          {capCheck.reason}
                        </p>
                      ) : (
                        <>
                          <Textarea
                            rows={2}
                            placeholder="Documented resolution decision…"
                            value={note}
                            onChange={(e) => setNotes((p) => ({ ...p, [d.id]: e.target.value }))}
                          />
                          <Button
                            size="sm"
                            disabled={!note.trim() || resolveDispute.isPending}
                            onClick={() =>
                              resolveDispute.mutate({ disputeId: d.id, resolutionNote: note })
                            }
                          >
                            Resolve Dispute & Resume Workflow
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </Card>
              );
            })
          ) : (
            <EmptyState
              icon={<CheckCircle2 className="w-6 h-6" />}
              title="No disputes recorded"
              description="All active projects are currently clear of unresolved disputes."
            />
          )}
        </div>
      </div>
    </AppShell>
  );
}
