import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Lock, ShieldCheck, ThumbsDown, ThumbsUp, Users, Vote } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  ApprovalProgress,
  Button,
  Card,
  EmptyState,
  FieldLabel,
  LoadingSkeleton,
  PageHeader,
  SeverityBadge,
  StatusBadge,
  Textarea,
} from '../components/ui';
import {
  useApprovals,
  useConfirmations,
  useCurrentUser,
  useIssues,
  useMutations,
  usePolicy,
  useVotes,
} from '../hooks/useQueries';
import { tallyAdvisoryVotes } from '../policies/governance';
import { canCaptainApproveForBlock, canConfirmIssue, canVoteOnIssueFunding } from '../policies/permissions';
import { formatPkr } from '../utils/format';

/* ================= FR-04: Community Confirmations ================= */

export function ConfirmationsPage() {
  const { data: user } = useCurrentUser();
  const { data: issues = [], isLoading } = useIssues();
  const { data: confirmations = [] } = useConfirmations();
  const { data: policy } = usePolicy();
  const { confirmIssue } = useMutations();

  const required = policy?.confirmationsRequired ?? 5;
  const eligibleList = issues.filter(
    (i) => i.status === 'reported' || i.status === 'confirmed',
  );

  return (
    <AppShell
      title="Community Confirmations"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Confirmations' }]}
    >
      <PageHeader
        eyebrow="FR-04 · Same-Block Household Verification"
        title="Household Confirmations"
        description={`Only verified households inside the same block may confirm an issue (1 per household, reporting household excluded). ${required} independent confirmations unlock normal committee review.`}
      />

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : eligibleList.length ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {eligibleList.map((issue) => {
            const count = confirmations.filter((c) => c.issueId === issue.id).length;
            const check = canConfirmIssue(user, issue);
            const already = Boolean(
              user?.householdId &&
                confirmations.some(
                  (c) => c.issueId === issue.id && c.householdId === user.householdId,
                ),
            );
            return (
              <Card key={issue.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-civic-emerald">
                      {issue.reference} · Block {issue.blockId}
                    </span>
                    <StatusBadge status={issue.status} />
                  </div>
                  <Link
                    to={`/issues/${issue.id}`}
                    className="block text-base font-bold text-civic-text hover:text-civic-emerald"
                  >
                    {issue.title}
                  </Link>
                  <p className="text-xs text-civic-muted">{issue.description}</p>
                  <SeverityBadge
                    severity={issue.officialSeverity ?? issue.reportedSeverity}
                    labelPrefix={issue.officialSeverity ? 'Official' : 'Reported'}
                  />
                </div>

                <div className="space-y-3 pt-3 border-t border-civic-border">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-civic-muted">
                      <Users className="w-3.5 h-3.5" /> Independent households confirmed
                    </span>
                    <strong className="tabular-nums text-civic-text">
                      {count} of {required}
                    </strong>
                  </div>
                  <div className="h-2 rounded-full bg-civic-bg border border-civic-border overflow-hidden">
                    <div
                      className="h-full bg-civic-emerald transition-all"
                      style={{ width: `${Math.min(100, Math.round((count * 100) / required))}%` }}
                    />
                  </div>
                  {already ? (
                    <div className="text-xs font-medium text-civic-success flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Confirmed by your household ({user?.householdId})
                    </div>
                  ) : check.allowed ? (
                    <Button
                      className="w-full"
                      size="sm"
                      disabled={confirmIssue.isPending}
                      onClick={() => confirmIssue.mutate(issue.id)}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Confirm This Block {issue.blockId} Issue
                    </Button>
                  ) : (
                    <div className="text-xs text-civic-muted bg-civic-bg border border-civic-border rounded-lg p-2.5 flex items-start gap-2">
                      <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{check.reason}</span>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="No issues awaiting confirmations"
          description="All current reports have already progressed or been closed."
        />
      )}
    </AppShell>
  );
}

/* ================= FR-06: Cross-Block Voting & Captain Funding Decisions ================= */

export function VotingPage() {
  const { data: user } = useCurrentUser();
  const { data: issues = [], isLoading } = useIssues();
  const { data: votes = [] } = useVotes();
  const { data: approvals = [] } = useApprovals('issue_funding');
  const { data: policy } = usePolicy();
  const { castVote, approveFunding } = useMutations();
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const candidates = issues.filter(
    (i) => i.status === 'confirmed' || i.status === 'under_review' || i.status === 'approved',
  );

  return (
    <AppShell
      title="Community Voting"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Voting & Funding Decisions' }]}
    >
      <PageHeader
        eyebrow="FR-06 · Cross-Block Conflict-of-Interest Governance"
        title={user?.role === 'captain' ? 'Funding Decisions & Approvals' : 'Cross-Block Funding Voting'}
        description="Advisory ballots are strictly separate from household confirmations. Residents and Captains cannot vote on or approve funding primarily benefiting their own block."
      />

      <div className="mb-5 p-3.5 rounded-xl bg-civic-soft border border-civic-emerald/25 text-xs text-civic-forest flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-civic-emerald shrink-0 mt-0.5" />
        <p>
          <strong>Proposed pilot rule (configurable):</strong> Strict majority of valid other-block
          resident ballots with at least {policy?.minResidentVotesForMajority ?? 2} valid ballots
          (ties do not pass), plus {policy?.requiredCaptainApprovals ?? 2} eligible Captain
          approvals from distinct blocks outside the target block.
        </p>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : candidates.length ? (
        <div className="space-y-4">
          {candidates.map((issue) => {
            const issueVotes = votes.filter((v) => v.issueId === issue.id);
            const tally = tallyAdvisoryVotes(issueVotes, policy);
            const myVote = issueVotes.find((v) => v.userId === user?.id);
            const issueApprovals = approvals.filter((a) => a.targetId === issue.id);
            const voteCheck = canVoteOnIssueFunding(user, issue);
            const capCheck = canCaptainApproveForBlock(user, issue.blockId);
            const myApproval = issueApprovals.find((a) => a.captainId === user?.id);
            const isOpen = issue.status === 'confirmed' || issue.status === 'under_review';

            return (
              <Card key={issue.id} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-civic-emerald bg-civic-soft px-2 py-0.5 rounded">
                        {issue.reference}
                      </span>
                      <span className="text-xs font-semibold text-civic-muted">
                        Block {issue.blockId} · {issue.category}
                      </span>
                      <StatusBadge status={issue.status} />
                      <SeverityBadge severity={issue.officialSeverity ?? issue.reportedSeverity} />
                    </div>
                    <Link
                      to={`/issues/${issue.id}`}
                      className="block text-lg font-bold text-civic-text hover:text-civic-emerald"
                    >
                      {issue.title}
                    </Link>
                    <p className="text-xs text-civic-muted max-w-3xl">{issue.description}</p>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <p className="text-[11px] text-civic-muted">Proposed Budget</p>
                    <p className="text-base font-bold tabular-nums text-civic-forest">
                      {issue.estimatedBudgetPkr ? formatPkr(issue.estimatedBudgetPkr) : 'Rs. 50,000 (default)'}
                    </p>
                  </div>
                </div>

                {/* Tally + Approval Progress */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-civic-bg border border-civic-border flex items-center justify-between gap-3">
                    <div className="text-xs">
                      <span className="font-semibold text-civic-text block">Advisory Vote Tally</span>
                      <span className="text-civic-muted">
                        {tally.passesAdvisoryMajority
                          ? 'Passes advisory majority'
                          : tally.isTie
                            ? 'Tied — does not pass'
                            : !tally.meetsMinimum
                              ? `Needs at least ${policy?.minResidentVotesForMajority ?? 2} valid ballots`
                              : 'Majority not met'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                      <span className="text-civic-success">{tally.yes} Yes</span>
                      <span className="text-civic-error">{tally.no} No</span>
                    </div>
                  </div>
                  <ApprovalProgress
                    current={issueApprovals.length}
                    required={policy?.requiredCaptainApprovals ?? 2}
                    label="Distinct-Block Captain Approvals"
                  />
                </div>

                {/* Resident Action Area */}
                {user?.role === 'resident' && isOpen && (
                  <div className="pt-2 border-t border-civic-border">
                    {myVote ? (
                      <p className="text-xs font-medium text-civic-success flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        You cast an advisory <strong>{myVote.choice.toUpperCase()}</strong> ballot from Block {myVote.blockId}.
                      </p>
                    ) : voteCheck.allowed ? (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Button
                          size="sm"
                          disabled={castVote.isPending}
                          onClick={() => castVote.mutate({ issueId: issue.id, choice: 'yes' })}
                        >
                          <ThumbsUp className="w-4 h-4" /> Vote Yes (Advisory)
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={castVote.isPending}
                          onClick={() => castVote.mutate({ issueId: issue.id, choice: 'no' })}
                        >
                          <ThumbsDown className="w-4 h-4" /> Vote No (Advisory)
                        </Button>
                      </div>
                    ) : (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                        <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                        <span>{voteCheck.reason}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Captain Approval Area */}
                {user?.role === 'captain' && isOpen && (
                  <div className="pt-3 border-t border-civic-border space-y-3">
                    {myApproval ? (
                      <p className="text-xs font-medium text-civic-success flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        You approved funding from Block {myApproval.captainBlockId}.
                      </p>
                    ) : !capCheck.allowed ? (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                        <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                        <span>{capCheck.reason}</span>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div>
                          <FieldLabel htmlFor={`reason-${issue.id}`} required>
                            Written approval rationale (Block {user.blockId} Captain)
                          </FieldLabel>
                          <Textarea
                            id={`reason-${issue.id}`}
                            rows={2}
                            value={reasons[issue.id] || ''}
                            onChange={(e) =>
                              setReasons((prev) => ({ ...prev, [issue.id]: e.target.value }))
                            }
                            placeholder="Document why this issue warrants a funded community project."
                          />
                        </div>
                        <Button
                          size="sm"
                          disabled={
                            approveFunding.isPending ||
                            !tally.passesAdvisoryMajority ||
                            !(reasons[issue.id] || '').trim()
                          }
                          onClick={() =>
                            approveFunding.mutate({
                              issueId: issue.id,
                              reason: reasons[issue.id] || '',
                            })
                          }
                        >
                          <ShieldCheck className="w-4 h-4" />
                          Record Funding Approval ({issueApprovals.length}/{policy?.requiredCaptainApprovals ?? 2})
                        </Button>
                        {!tally.passesAdvisoryMajority && (
                          <p className="text-[11px] text-civic-warning">
                            Funding approval unlocks once advisory voting achieves a strict Yes
                            majority with at least {policy?.minResidentVotesForMajority ?? 2} valid ballots.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {issue.linkedProjectId && (
                  <div className="pt-2 border-t border-civic-border flex items-center justify-between text-xs">
                    <span className="text-civic-success font-medium">
                      Approved and converted into a repair project.
                    </span>
                    <Link
                      to={`/projects/${issue.linkedProjectId}`}
                      className="font-semibold text-civic-emerald hover:underline"
                    >
                      Open Linked Project →
                    </Link>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Vote className="w-6 h-6" />}
          title="No issues in voting queue"
          description="Issues enter funding voting once confirmed or moved to committee review."
        />
      )}
    </AppShell>
  );
}
