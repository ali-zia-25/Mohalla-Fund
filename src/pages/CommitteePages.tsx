import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ClipboardCheck, ShieldAlert, Wrench } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { UtilityChecklist } from '../components/shared/DomainCards';
import {
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
  SeverityBadge,
  StatusBadge,
  Textarea,
} from '../components/ui';
import {
  useConfirmations,
  useCurrentUser,
  useIssues,
  useMutations,
  usePolicy,
  useProjects,
  useUtilities,
} from '../hooks/useQueries';
import {
  SEVERITY_LEVELS,
  type Severity,
  type UtilityStatus,
  type UtilityType,
} from '../types';

const SEVERITY_RANK: Record<Severity, number> = {
  'Safety-Critical': 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

/* ================= FR-05: Committee Issue Review & Severity Triage ================= */

export function CommitteeReviewPage() {
  const { data: issues = [], isLoading } = useIssues();
  const { data: confirmations = [] } = useConfirmations();
  const { data: policy } = usePolicy();
  const {
    assignSeverity,
    recordSafetyException,
    recordEmergencyReferral,
    moveToReview,
    deferIssue,
    rejectIssue,
  } = useMutations();

  const [selectedSeverity, setSelectedSeverity] = useState<Record<string, Severity>>({});
  const [reasonDraft, setReasonDraft] = useState<Record<string, string>>({});

  // Exact PRD Priority Order:
  // 1. Safety-critical first
  // 2. Higher official severity
  // 3. Confirmation count
  // 4. Issue age tie-breaker (oldest first)
  const sortedIssues = useMemo(() => {
    return [...issues].sort((a, b) => {
      const aCrit =
        a.officialSeverity === 'Safety-Critical' || a.reportedSeverity === 'Safety-Critical' ? 1 : 0;
      const bCrit =
        b.officialSeverity === 'Safety-Critical' || b.reportedSeverity === 'Safety-Critical' ? 1 : 0;
      if (bCrit !== aCrit) return bCrit - aCrit;

      const aRank = a.officialSeverity ? SEVERITY_RANK[a.officialSeverity] : 0;
      const bRank = b.officialSeverity ? SEVERITY_RANK[b.officialSeverity] : 0;
      if (bRank !== aRank) return bRank - aRank;

      const aConf = confirmations.filter((c) => c.issueId === a.id).length;
      const bConf = confirmations.filter((c) => c.issueId === b.id).length;
      if (bConf !== aConf) return bConf - aConf;

      return Date.parse(a.createdAt) - Date.parse(b.createdAt);
    });
  }, [issues, confirmations]);

  const required = policy?.confirmationsRequired ?? 5;

  return (
    <AppShell
      title="Issue Review & Triage"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Issue Review' }]}
    >
      <PageHeader
        eyebrow="FR-05 · Human Severity Triage (No AI Scoring)"
        title="Committee Review Queue"
        description="Prioritized by safety-critical status, official severity, confirmation count, and age. Safety exceptions never auto-approve funding."
      />

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="space-y-4">
          {sortedIssues.map((issue) => {
            const count = confirmations.filter((c) => c.issueId === issue.id).length;
            const isSafety =
              issue.reportedSeverity === 'Safety-Critical' ||
              issue.officialSeverity === 'Safety-Critical';
            const sevValue =
              selectedSeverity[issue.id] ?? issue.officialSeverity ?? issue.reportedSeverity;
            const reason = reasonDraft[issue.id] ?? '';
            const isTerminal =
              issue.status === 'approved' ||
              issue.status === 'rejected' ||
              issue.status === 'archived';

            return (
              <Card key={issue.id} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-civic-emerald bg-civic-soft px-2 py-0.5 rounded">
                        {issue.reference}
                      </span>
                      <span className="text-xs text-civic-muted">
                        Block {issue.blockId} · {issue.category}
                      </span>
                      <StatusBadge status={issue.status} />
                      <SeverityBadge severity={issue.reportedSeverity} labelPrefix="Reported" />
                      <SeverityBadge severity={issue.officialSeverity} labelPrefix="Official" />
                    </div>
                    <Link
                      to={`/issues/${issue.id}`}
                      className="block text-base font-bold text-civic-text hover:text-civic-emerald"
                    >
                      {issue.title}
                    </Link>
                    <p className="text-xs text-civic-muted">
                      Confirmations: <strong className="tabular-nums">{count}/{required}</strong>
                      {issue.safetyExceptionRecorded && ' · Safety exception recorded'}
                      {issue.emergencyReferralRecorded && ' · Emergency referral logged'}
                    </p>
                  </div>
                </div>

                {isSafety && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-civic-error shrink-0" />
                    <span>
                      Safety-Critical issue — does not wait for 5 confirmations to enter review or
                      record an emergency referral.
                    </span>
                  </div>
                )}

                {!isTerminal && (
                  <div className="pt-3 border-t border-civic-border grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
                    <div className="lg:col-span-3">
                      <FieldLabel htmlFor={`sev-${issue.id}`}>Official severity</FieldLabel>
                      <Select
                        id={`sev-${issue.id}`}
                        value={sevValue}
                        onChange={(e) =>
                          setSelectedSeverity((p) => ({
                            ...p,
                            [issue.id]: e.target.value as Severity,
                          }))
                        }
                      >
                        {SEVERITY_LEVELS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </Select>
                    </div>
                    <div className="lg:col-span-9">
                      <FieldLabel htmlFor={`rsn-${issue.id}`} required>
                        Reason / review note (required for all triage actions)
                      </FieldLabel>
                      <Input
                        id={`rsn-${issue.id}`}
                        value={reason}
                        onChange={(e) =>
                          setReasonDraft((p) => ({ ...p, [issue.id]: e.target.value }))
                        }
                        placeholder="Record clear justification for audit history…"
                      />
                    </div>
                    <div className="lg:col-span-12 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={!reason.trim() || assignSeverity.isPending}
                        onClick={() =>
                          assignSeverity.mutate({
                            issueId: issue.id,
                            severity: sevValue,
                            reason,
                          })
                        }
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" /> Assign Severity
                      </Button>

                      {issue.status === 'reported' && isSafety && (
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={!reason.trim() || recordSafetyException.isPending}
                          onClick={() => recordSafetyException.mutate({ issueId: issue.id, reason })}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" /> Record Safety Exception
                        </Button>
                      )}

                      {isSafety && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!reason.trim() || recordEmergencyReferral.isPending}
                          onClick={() => recordEmergencyReferral.mutate({ issueId: issue.id, note: reason })}
                        >
                          Log Emergency Referral
                        </Button>
                      )}

                      {(issue.status === 'confirmed' || (issue.status === 'reported' && isSafety)) && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={moveToReview.isPending}
                          onClick={() => moveToReview.mutate({ issueId: issue.id, reason })}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Move to Review
                        </Button>
                      )}

                      {(issue.status === 'confirmed' || issue.status === 'under_review') && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!reason.trim() || deferIssue.isPending}
                          onClick={() => deferIssue.mutate({ issueId: issue.id, reason })}
                        >
                          Defer (Keep in Review)
                        </Button>
                      )}

                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-civic-error hover:bg-red-50"
                        disabled={!reason.trim() || rejectIssue.isPending}
                        onClick={() => rejectIssue.mutate({ issueId: issue.id, reason })}
                      >
                        Reject Issue
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}

/* ================= FR-15: Manual Utility Coordination (P1 Feature Flag Preview) ================= */

export function UtilityCoordinationPage() {
  const { data: user } = useCurrentUser();
  const { data: projects = [], isLoading } = useProjects();
  const { data: utilities = [] } = useUtilities();
  const { updateUtilityCheck, recordUtilityProceedReason } = useMutations();

  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [utilityType, setUtilityType] = useState<UtilityType>('sewerage');
  const [status, setStatus] = useState<UtilityStatus>('pending');
  const [source, setSource] = useState('');
  const [confirmedDate, setConfirmedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [proceedReason, setProceedReason] = useState('');

  const activeProject = projects.find((p) => p.id === selectedProjectId) ?? projects[0];
  const projectChecks = activeProject
    ? utilities.filter((u) => u.projectId === activeProject.id)
    : [];

  return (
    <AppShell
      title="Utility Coordination (P1 Preview)"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Utility Coordination' }]}
    >
      <PageHeader
        eyebrow="FR-15 · Proposed P1 Feature Flag Preview (Not Automated)"
        title="Manual Utility Coordination Checklist"
        description="Supports the 'dig once' objective to reduce avoidable road re-excavation. 'No known pending work' does not guarantee clearance; 'Unknown' is never treated as cleared."
      />

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : !activeProject ? (
        <EmptyState
          icon={<Wrench className="w-6 h-6" />}
          title="No projects available"
          description="Approved projects appear here for manual utility checks."
        />
      ) : (
        <div className="space-y-5">
          <Card className="p-4 flex flex-wrap items-center gap-3">
            <FieldLabel htmlFor="util-proj">Select project</FieldLabel>
            <Select
              id="util-proj"
              className="max-w-md"
              value={activeProject.id}
              onChange={(e) => setSelectedProjectId(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.reference} — {p.title} (Block {p.blockId})
                </option>
              ))}
            </Select>
          </Card>

          <UtilityChecklist checks={projectChecks} />

          {user?.role === 'captain' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <Card className="p-5 space-y-4">
                <h2 className="text-base font-bold text-civic-text">Update Manual Check</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <FieldLabel htmlFor="u-type">Utility</FieldLabel>
                    <Select
                      id="u-type"
                      value={utilityType}
                      onChange={(e) => setUtilityType(e.target.value as UtilityType)}
                    >
                      <option value="sewerage">Sewerage</option>
                      <option value="gas">Gas</option>
                      <option value="water">Water</option>
                      <option value="electricity">Electricity</option>
                    </Select>
                  </div>
                  <div>
                    <FieldLabel htmlFor="u-status">Status</FieldLabel>
                    <Select
                      id="u-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as UtilityStatus)}
                    >
                      <option value="pending">Pending</option>
                      <option value="no_known_pending_work">No known pending work</option>
                      <option value="unknown">Unknown</option>
                      <option value="not_applicable">Not applicable</option>
                    </Select>
                  </div>
                  <div>
                    <FieldLabel htmlFor="u-source" required>Information source</FieldLabel>
                    <Input
                      id="u-source"
                      value={source}
                      onChange={(e) => setSource(e.target.value)}
                      placeholder="e.g. Manual call / local note"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="u-date">Confirmation date</FieldLabel>
                    <Input
                      id="u-date"
                      type="date"
                      value={confirmedDate}
                      onChange={(e) => setConfirmedDate(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <FieldLabel htmlFor="u-notes">Notes</FieldLabel>
                  <Textarea
                    id="u-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
                <Button
                  disabled={!source.trim() || updateUtilityCheck.isPending}
                  onClick={() =>
                    updateUtilityCheck.mutate({
                      projectId: activeProject.id,
                      utility: utilityType,
                      status,
                      source,
                      confirmedDate: confirmedDate || null,
                      notes,
                    })
                  }
                >
                  Save Manual Check
                </Button>
              </Card>

              <Card className="p-5 space-y-4">
                <h2 className="text-base font-bold text-civic-text">
                  Record Proceed Reason (If Pending / Unknown)
                </h2>
                <p className="text-xs text-civic-muted">
                  If any utility remains Pending or Unknown, Captains must document why work should
                  proceed or defer excavation.
                </p>
                {activeProject.utilityOverrideReason && (
                  <p className="text-xs bg-civic-soft p-3 rounded-lg border border-civic-emerald/20">
                    Current recorded reason: <strong>{activeProject.utilityOverrideReason}</strong>
                  </p>
                )}
                <Textarea
                  rows={3}
                  value={proceedReason}
                  onChange={(e) => setProceedReason(e.target.value)}
                  placeholder="Document rationale for proceeding despite pending/unknown checks…"
                />
                <Button
                  variant="secondary"
                  disabled={!proceedReason.trim() || recordUtilityProceedReason.isPending}
                  onClick={() =>
                    recordUtilityProceedReason.mutate(
                      { projectId: activeProject.id, reason: proceedReason },
                      { onSuccess: () => setProceedReason('') },
                    )
                  }
                >
                  Record Proceed Rationale
                </Button>
              </Card>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
