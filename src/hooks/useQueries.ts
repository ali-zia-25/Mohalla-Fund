import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { activeService } from '../services';
import type {
  AssignUserInput,
  CreateIssueInput,
  DecideRegistrationInput,
  RecordCorrectionInput,
  RecordPledgeInput,
  RecordReceiptInput,
  RegisterRequestInput,
  SubmitBidInput,
  SubmitDisputeInput,
  UpdateUtilityCheckInput,
  UploadEvidenceInput,
} from '../services/contracts';
import type { BlockId, GovernancePolicy, Severity } from '../types';

export const qk = {
  currentUser: ['auth', 'currentUser'] as const,
  demoAccounts: ['auth', 'demoAccounts'] as const,
  blocks: ['guardian', 'blocks'] as const,
  households: ['guardian', 'households'] as const,
  users: ['guardian', 'users'] as const,
  requests: ['registrations', 'list'] as const,
  auditEvents: ['guardian', 'auditEvents'] as const,
  policy: ['guardian', 'policy'] as const,
  issues: ['issues', 'list'] as const,
  issue: (id: string) => ['issues', 'detail', id] as const,
  confirmations: (issueId?: string) => ['confirmations', issueId ?? 'all'] as const,
  votes: (issueId?: string) => ['votes', issueId ?? 'all'] as const,
  decisions: (issueId?: string) => ['decisions', issueId ?? 'all'] as const,
  approvals: (targetType?: string, targetId?: string) =>
    ['approvals', targetType ?? 'all', targetId ?? 'all'] as const,
  projects: ['projects', 'list'] as const,
  project: (id: string) => ['projects', 'detail', id] as const,
  ledger: (projectId?: string) => ['ledger', projectId ?? 'all'] as const,
  bids: (projectId?: string) => ['bids', projectId ?? 'all'] as const,
  milestones: (projectId?: string) => ['milestones', projectId ?? 'all'] as const,
  evidence: (milestoneId?: string) => ['evidence', milestoneId ?? 'all'] as const,
  disputes: (projectId?: string) => ['disputes', projectId ?? 'all'] as const,
  utilities: (projectId?: string) => ['utilities', projectId ?? 'all'] as const,
  transparency: ['public', 'transparency'] as const,
  publicProject: (id: string) => ['public', 'project', id] as const,
};

function getErrorMsg(err: unknown): string {
  return err instanceof Error ? err.message : 'Operation failed.';
}

export function useCurrentUser() {
  return useQuery({
    queryKey: qk.currentUser,
    queryFn: ({ signal }) => activeService.auth.getCurrentUser({ signal }),
    staleTime: 30_000,
  });
}

export function useDemoAccounts() {
  return useQuery({
    queryKey: qk.demoAccounts,
    queryFn: ({ signal }) => activeService.auth.listDemoAccounts({ signal }),
    enabled: activeService.mode === 'mock',
  });
}

export function useBlocks() {
  return useQuery({
    queryKey: qk.blocks,
    queryFn: ({ signal }) => activeService.guardian.listBlocks({ signal }),
  });
}

export function useIssues() {
  return useQuery({
    queryKey: qk.issues,
    queryFn: ({ signal }) => activeService.issues.list({ signal }),
  });
}

export function useIssue(id: string) {
  return useQuery({
    queryKey: qk.issue(id),
    queryFn: ({ signal }) => activeService.issues.get(id, { signal }),
    enabled: Boolean(id),
  });
}

export function useConfirmations(issueId?: string) {
  return useQuery({
    queryKey: qk.confirmations(issueId),
    queryFn: ({ signal }) => activeService.issues.listConfirmations(issueId, { signal }),
  });
}

export function useVotes(issueId?: string) {
  return useQuery({
    queryKey: qk.votes(issueId),
    queryFn: ({ signal }) => activeService.issues.listVotes(issueId, { signal }),
  });
}

export function useDecisions(issueId?: string) {
  return useQuery({
    queryKey: qk.decisions(issueId),
    queryFn: ({ signal }) => activeService.issues.listDecisions(issueId, { signal }),
  });
}

export function useApprovals(targetType?: 'issue_funding' | 'vendor_selection' | 'evidence_review' | 'release_approval', targetId?: string) {
  return useQuery({
    queryKey: qk.approvals(targetType, targetId),
    queryFn: ({ signal }) => activeService.issues.listApprovals(targetType, targetId, { signal }),
  });
}

export function useProjects() {
  return useQuery({
    queryKey: qk.projects,
    queryFn: ({ signal }) => activeService.projects.list({ signal }),
  });
}

export function useProject(id: string) {
  return useQuery({
    queryKey: qk.project(id),
    queryFn: ({ signal }) => activeService.projects.get(id, { signal }),
    enabled: Boolean(id),
  });
}

export function useLedger(projectId?: string) {
  return useQuery({
    queryKey: qk.ledger(projectId),
    queryFn: ({ signal }) => activeService.projects.listLedger(projectId, { signal }),
  });
}

export function useBids(projectId?: string) {
  return useQuery({
    queryKey: qk.bids(projectId),
    queryFn: ({ signal }) => activeService.projects.listBids(projectId, { signal }),
  });
}

export function useMilestones(projectId?: string) {
  return useQuery({
    queryKey: qk.milestones(projectId),
    queryFn: ({ signal }) => activeService.milestones.list(projectId, { signal }),
  });
}

export function useEvidence(milestoneId?: string) {
  return useQuery({
    queryKey: qk.evidence(milestoneId),
    queryFn: ({ signal }) => activeService.milestones.listEvidence(milestoneId, { signal }),
  });
}

export function useDisputes(projectId?: string) {
  return useQuery({
    queryKey: qk.disputes(projectId),
    queryFn: ({ signal }) => activeService.disputes.list(projectId, { signal }),
  });
}

export function useUtilities(projectId?: string) {
  return useQuery({
    queryKey: qk.utilities(projectId),
    queryFn: ({ signal }) => activeService.utilities.list(projectId, { signal }),
  });
}

export function useTransparency() {
  return useQuery({
    queryKey: qk.transparency,
    queryFn: ({ signal }) => activeService.public.getTransparencySnapshot({ signal }),
  });
}

export function usePublicProject(id: string) {
  return useQuery({
    queryKey: qk.publicProject(id),
    queryFn: ({ signal }) => activeService.public.getPublicProject(id, { signal }),
    enabled: Boolean(id),
  });
}

export function usePolicy() {
  return useQuery({
    queryKey: qk.policy,
    queryFn: ({ signal }) => activeService.guardian.getPolicy({ signal }),
  });
}

export function useRequests(enabled = true) {
  return useQuery({
    queryKey: qk.requests,
    queryFn: ({ signal }) => activeService.registrations.list({ signal }),
    enabled,
  });
}

export function useUsers(enabled = true) {
  return useQuery({
    queryKey: qk.users,
    queryFn: ({ signal }) => activeService.guardian.listUsers({ signal }),
    enabled,
  });
}

export function useHouseholds(enabled = true) {
  return useQuery({
    queryKey: qk.households,
    queryFn: ({ signal }) => activeService.guardian.listHouseholds({ signal }),
    enabled,
  });
}

export function useAuditEvents(enabled = true) {
  return useQuery({
    queryKey: qk.auditEvents,
    queryFn: ({ signal }) => activeService.guardian.listAuditEvents({ signal }),
    enabled,
  });
}

export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export function useMutations() {
  const qc = useQueryClient();
  const invalidateAll = () => qc.invalidateQueries();

  return {
    loginDemo: useMutation({
      mutationFn: (userId: string) => activeService.auth.loginDemo(userId),
      onSuccess: (user) => {
        qc.setQueryData(qk.currentUser, user);
        invalidateAll();
        toast.success(`Signed in as ${user.name} (${user.role})`);
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    loginCredentials: useMutation({
      mutationFn: (creds: { email: string; password: string }) =>
        activeService.auth.loginWithCredentials(creds),
      onSuccess: (user) => {
        qc.setQueryData(qk.currentUser, user);
        invalidateAll();
        toast.success(`Welcome back, ${user.name}`);
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    logout: useMutation({
      mutationFn: () => activeService.auth.logout(),
      onSuccess: () => {
        qc.setQueryData(qk.currentUser, null);
        invalidateAll();
        toast.success('Signed out.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    submitRegistration: useMutation({
      mutationFn: (input: RegisterRequestInput) => activeService.registrations.submit(input),
      onSuccess: () => {
        invalidateAll();
        toast.success('Registration request submitted for Guardian verification.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    decideRegistration: useMutation({
      mutationFn: ({ id, input }: { id: string; input: DecideRegistrationInput }) =>
        activeService.registrations.decide(id, input),
      onSuccess: (_, vars) => {
        invalidateAll();
        toast.success(`Registration ${vars.input.status}.`);
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    assignUser: useMutation({
      mutationFn: ({ userId, input }: { userId: string; input: AssignUserInput }) =>
        activeService.guardian.assignUser(userId, input),
      onSuccess: () => {
        invalidateAll();
        toast.success('User assignment updated.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    createHousehold: useMutation({
      mutationFn: (input: { label: string; blockId: BlockId; verified: boolean }) =>
        activeService.guardian.createHousehold(input),
      onSuccess: () => {
        invalidateAll();
        toast.success('Household record created.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    verifyHousehold: useMutation({
      mutationFn: ({ householdId, verified }: { householdId: string; verified: boolean }) =>
        activeService.guardian.verifyHousehold(householdId, verified),
      onSuccess: () => {
        invalidateAll();
        toast.success('Household verification status updated.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    updatePolicy: useMutation({
      mutationFn: (patch: Partial<GovernancePolicy>) => activeService.guardian.updatePolicy(patch),
      onSuccess: () => {
        invalidateAll();
        toast.success('Demo governance parameters updated.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    createIssue: useMutation({
      mutationFn: (input: CreateIssueInput) => activeService.issues.create(input),
      onSuccess: (issue) => {
        invalidateAll();
        toast.success(`Issue ${issue.reference} submitted.`);
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    confirmIssue: useMutation({
      mutationFn: (issueId: string) => activeService.issues.confirm(issueId),
      onSuccess: () => {
        invalidateAll();
        toast.success('Independent household confirmation recorded.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    assignSeverity: useMutation({
      mutationFn: ({ issueId, severity, reason }: { issueId: string; severity: Severity; reason: string }) =>
        activeService.issues.assignSeverity(issueId, severity, reason),
      onSuccess: () => {
        invalidateAll();
        toast.success('Official severity assigned.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    recordSafetyException: useMutation({
      mutationFn: ({ issueId, reason }: { issueId: string; reason: string }) =>
        activeService.issues.recordSafetyException(issueId, reason),
      onSuccess: () => {
        invalidateAll();
        toast.success('Safety review exception recorded (funding not auto-approved).');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    recordEmergencyReferral: useMutation({
      mutationFn: ({ issueId, note }: { issueId: string; note: string }) =>
        activeService.issues.recordEmergencyReferral(issueId, note),
      onSuccess: () => {
        invalidateAll();
        toast.success('Manual emergency referral logged.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    moveToReview: useMutation({
      mutationFn: ({ issueId, reason }: { issueId: string; reason: string }) =>
        activeService.issues.moveToReview(issueId, reason),
      onSuccess: () => {
        invalidateAll();
        toast.success('Issue moved to under review.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    deferIssue: useMutation({
      mutationFn: ({ issueId, reason }: { issueId: string; reason: string }) =>
        activeService.issues.defer(issueId, reason),
      onSuccess: () => {
        invalidateAll();
        toast.success('Issue deferred with recorded reason.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    rejectIssue: useMutation({
      mutationFn: ({ issueId, reason }: { issueId: string; reason: string }) =>
        activeService.issues.reject(issueId, reason),
      onSuccess: () => {
        invalidateAll();
        toast.success('Issue rejected with recorded reason.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    castVote: useMutation({
      mutationFn: ({ issueId, choice }: { issueId: string; choice: 'yes' | 'no' }) =>
        activeService.issues.castVote(issueId, choice),
      onSuccess: () => {
        invalidateAll();
        toast.success('Advisory funding ballot recorded.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    approveFunding: useMutation({
      mutationFn: ({ issueId, reason }: { issueId: string; reason: string }) =>
        activeService.issues.approveFunding(issueId, reason),
      onSuccess: (res) => {
        invalidateAll();
        toast.success(
          res.project
            ? `Funding approved! Created project ${res.project.reference}.`
            : 'Captain funding approval recorded (awaiting 2nd distinct-block Captain).',
        );
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    recordPledge: useMutation({
      mutationFn: (input: RecordPledgeInput) => activeService.projects.recordPledge(input),
      onSuccess: () => {
        invalidateAll();
        toast.success('Simulated pledge recorded. Confirmed balance stays unchanged until receipt verification.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    recordReceipt: useMutation({
      mutationFn: (input: RecordReceiptInput) => activeService.projects.recordReceipt(input),
      onSuccess: () => {
        invalidateAll();
        toast.success('Simulated receipt recorded in the append-only ledger.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    recordCorrection: useMutation({
      mutationFn: (input: RecordCorrectionInput) => activeService.projects.recordCorrection(input),
      onSuccess: () => {
        invalidateAll();
        toast.success('Append-only correction entry recorded.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    submitBid: useMutation({
      mutationFn: (input: SubmitBidInput) => activeService.projects.submitBid(input),
      onSuccess: () => {
        invalidateAll();
        toast.success('Bid submitted for committee review.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    approveVendorSelection: useMutation({
      mutationFn: ({ projectId, bidId, rationale }: { projectId: string; bidId: string; rationale: string }) =>
        activeService.projects.approveVendorSelection(projectId, bidId, rationale),
      onSuccess: (res) => {
        invalidateAll();
        toast.success(
          res.project.selectedVendorId
            ? 'Vendor selected with 2 independent Captain approvals.'
            : 'Vendor approval recorded (1/2).',
        );
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    startWork: useMutation({
      mutationFn: (projectId: string) => activeService.projects.startWork(projectId),
      onSuccess: () => {
        invalidateAll();
        toast.success('Project moved to In Progress.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    uploadEvidence: useMutation({
      mutationFn: (input: UploadEvidenceInput) => activeService.milestones.uploadEvidence(input),
      onSuccess: () => {
        invalidateAll();
        toast.success('Work diary evidence uploaded.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    markPrivacyReviewed: useMutation({
      mutationFn: ({ evidenceId, reviewed }: { evidenceId: string; reviewed: boolean }) =>
        activeService.milestones.markEvidencePrivacyReviewed(evidenceId, reviewed),
      onSuccess: () => {
        invalidateAll();
        toast.success('Evidence privacy review flag updated.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    reviewEvidence: useMutation({
      mutationFn: ({
        milestoneId,
        decision,
        reason,
      }: {
        milestoneId: string;
        decision: 'approve' | 'reject';
        reason: string;
      }) => activeService.milestones.reviewEvidence(milestoneId, decision, reason),
      onSuccess: (_, vars) => {
        invalidateAll();
        toast.success(
          vars.decision === 'approve' ? 'Evidence approval recorded.' : 'Evidence rejected for resubmission.',
        );
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    approveRelease: useMutation({
      mutationFn: ({ milestoneId, reason }: { milestoneId: string; reason: string }) =>
        activeService.milestones.approveRelease(milestoneId, reason),
      onSuccess: (res) => {
        invalidateAll();
        toast.success(
          res.milestone.status === 'release_approved'
            ? 'Release approved (2/2). Disbursement must be recorded separately.'
            : 'Release approval recorded (1/2).',
        );
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    recordDisbursement: useMutation({
      mutationFn: ({
        milestoneId,
        reference,
        note,
        idempotencyKey,
      }: {
        milestoneId: string;
        reference: string;
        note?: string;
        idempotencyKey?: string;
      }) =>
        activeService.milestones.recordDisbursement(milestoneId, {
          reference,
          note,
          idempotencyKey,
        }),
      onSuccess: () => {
        invalidateAll();
        toast.success('Simulated disbursement recorded (no real money moved).');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    completeProject: useMutation({
      mutationFn: (projectId: string) => activeService.milestones.completeProject(projectId),
      onSuccess: () => {
        invalidateAll();
        toast.success('Project marked as completed.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    submitDispute: useMutation({
      mutationFn: (input: SubmitDisputeInput) => activeService.disputes.submit(input),
      onSuccess: () => {
        invalidateAll();
        toast.success('Dispute submitted. Project release actions are now frozen.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    routeDispute: useMutation({
      mutationFn: ({ disputeId, note }: { disputeId: string; note: string }) =>
        activeService.disputes.routeByGuardian(disputeId, note),
      onSuccess: () => {
        invalidateAll();
        toast.success('Dispute routed for non-conflicted Captain review.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    resolveDispute: useMutation({
      mutationFn: ({ disputeId, resolutionNote }: { disputeId: string; resolutionNote: string }) =>
        activeService.disputes.resolveByCaptain(disputeId, resolutionNote),
      onSuccess: () => {
        invalidateAll();
        toast.success('Dispute resolved with documented committee decision.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    updateUtilityCheck: useMutation({
      mutationFn: (input: UpdateUtilityCheckInput) => activeService.utilities.update(input),
      onSuccess: () => {
        invalidateAll();
        toast.success('Manual utility check updated.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    recordUtilityProceedReason: useMutation({
      mutationFn: ({ projectId, reason }: { projectId: string; reason: string }) =>
        activeService.utilities.recordProceedReason(projectId, reason),
      onSuccess: () => {
        invalidateAll();
        toast.success('Proceed rationale recorded for utility warning.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    resetDemo: useMutation({
      mutationFn: () => activeService.demo.resetAll(),
      onSuccess: () => {
        qc.setQueryData(qk.currentUser, null);
        invalidateAll();
        toast.success('Demo environment reset to fresh Model Town seed.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),

    loadWalkthrough: useMutation({
      mutationFn: () => activeService.demo.loadCompletedWalkthrough(),
      onSuccess: () => {
        invalidateAll();
        toast.success('Loaded completed Block B Rs. 50,000 walkthrough snapshot.');
      },
      onError: (err) => toast.error(getErrorMsg(err)),
    }),
  };
}
