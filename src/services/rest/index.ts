import type { MohallaService, ServiceError } from '../contracts';
import { apiRequest, ENDPOINTS } from './client';

function unavailableInRest(label: string): ServiceError {
  const err = new Error(`${label} is only available in Demo Mock Mode.`) as ServiceError;
  err.status = 403;
  err.code = 'MOCK_ONLY';
  return err;
}

/**
 * Provisional REST adapter matching the exact MohallaService async contract.
 * No silent fallback to mock data is permitted on API failure.
 */
export const restService: MohallaService = {
  mode: 'rest',

  auth: {
    getCurrentUser: (opts) => apiRequest({ method: 'GET', url: ENDPOINTS.authMe, signal: opts?.signal }),
    loginDemo: () => Promise.reject(unavailableInRest('Demo account switching')),
    loginWithCredentials: (credentials, opts) =>
      apiRequest({ method: 'POST', url: ENDPOINTS.authLogin, data: credentials, signal: opts?.signal }),
    logout: (opts) => apiRequest({ method: 'POST', url: ENDPOINTS.authLogout, signal: opts?.signal }),
    listDemoAccounts: () => Promise.resolve([]),
  },

  registrations: {
    list: (opts) => apiRequest({ method: 'GET', url: ENDPOINTS.registrations, signal: opts?.signal }),
    submit: (input, opts) =>
      apiRequest({ method: 'POST', url: ENDPOINTS.registrations, data: input, signal: opts?.signal }),
    decide: (requestId, input, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.registrationDecisions(requestId),
        data: input,
        signal: opts?.signal,
      }),
  },

  guardian: {
    listUsers: (opts) => apiRequest({ method: 'GET', url: ENDPOINTS.profiles, signal: opts?.signal }),
    assignUser: (userId, input, opts) =>
      apiRequest({
        method: 'PATCH',
        url: ENDPOINTS.profileAssign(userId),
        data: input,
        signal: opts?.signal,
      }),
    listBlocks: (opts) => apiRequest({ method: 'GET', url: ENDPOINTS.blocks, signal: opts?.signal }),
    listHouseholds: (opts) => apiRequest({ method: 'GET', url: ENDPOINTS.households, signal: opts?.signal }),
    createHousehold: (input, opts) =>
      apiRequest({ method: 'POST', url: ENDPOINTS.households, data: input, signal: opts?.signal }),
    verifyHousehold: (householdId, verified, opts) =>
      apiRequest({
        method: 'PATCH',
        url: ENDPOINTS.householdVerify(householdId),
        data: { verified },
        signal: opts?.signal,
      }),
    listAuditEvents: (opts) => apiRequest({ method: 'GET', url: ENDPOINTS.auditEvents, signal: opts?.signal }),
    getPolicy: (opts) => apiRequest({ method: 'GET', url: ENDPOINTS.policy, signal: opts?.signal }),
    updatePolicy: (patch, opts) =>
      apiRequest({ method: 'PATCH', url: ENDPOINTS.policy, data: patch, signal: opts?.signal }),
  },

  issues: {
    list: (opts) => apiRequest({ method: 'GET', url: ENDPOINTS.issues, signal: opts?.signal }),
    get: (id, opts) => apiRequest({ method: 'GET', url: ENDPOINTS.issueById(id), signal: opts?.signal }),
    create: (input, opts) =>
      apiRequest({ method: 'POST', url: ENDPOINTS.issues, data: input, signal: opts?.signal }),
    confirm: (id, opts) =>
      apiRequest({ method: 'POST', url: ENDPOINTS.issueConfirmations(id), signal: opts?.signal }),
    listConfirmations: (issueId, opts) =>
      apiRequest({
        method: 'GET',
        url: issueId ? ENDPOINTS.issueConfirmations(issueId) : '/confirmations',
        signal: opts?.signal,
      }),
    assignSeverity: (id, severity, reason, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.issueTriage(id),
        data: { action: 'assign_severity', severity, reason },
        signal: opts?.signal,
      }),
    recordSafetyException: (id, reason, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.issueTriage(id),
        data: { action: 'safety_exception', reason },
        signal: opts?.signal,
      }),
    recordEmergencyReferral: (id, note, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.issueTriage(id),
        data: { action: 'emergency_referral', note },
        signal: opts?.signal,
      }),
    moveToReview: (id, reason, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.issueDecisions(id),
        data: { action: 'move_to_review', reason },
        signal: opts?.signal,
      }),
    defer: (id, reason, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.issueDecisions(id),
        data: { action: 'defer', reason },
        signal: opts?.signal,
      }),
    reject: (id, reason, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.issueDecisions(id),
        data: { action: 'reject', reason },
        signal: opts?.signal,
      }),
    archiveStale: (id, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.issueDecisions(id),
        data: { action: 'archive' },
        signal: opts?.signal,
      }),
    castVote: (id, choice, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.issueVotes(id),
        data: { choice },
        signal: opts?.signal,
      }),
    listVotes: (issueId, opts) =>
      apiRequest({
        method: 'GET',
        url: issueId ? ENDPOINTS.issueVotes(issueId) : '/votes',
        signal: opts?.signal,
      }),
    approveFunding: (id, reason, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.issueApprovals(id),
        data: { reason },
        idempotencyKey: opts?.idempotencyKey,
        signal: opts?.signal,
      }),
    listDecisions: (issueId, opts) =>
      apiRequest({
        method: 'GET',
        url: issueId ? ENDPOINTS.issueDecisions(issueId) : '/decisions',
        signal: opts?.signal,
      }),
    listApprovals: (targetType, targetId, opts) =>
      apiRequest({
        method: 'GET',
        url: '/approvals',
        params: { targetType, targetId },
        signal: opts?.signal,
      }),
  },

  projects: {
    list: (opts) => apiRequest({ method: 'GET', url: ENDPOINTS.projects, signal: opts?.signal }),
    get: (id, opts) => apiRequest({ method: 'GET', url: ENDPOINTS.projectById(id), signal: opts?.signal }),
    listLedger: (projectId, opts) =>
      apiRequest({
        method: 'GET',
        url: projectId ? ENDPOINTS.projectLedger(projectId) : '/ledger',
        signal: opts?.signal,
      }),
    recordPledge: (input, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.projectPledges(input.projectId),
        data: input,
        idempotencyKey: opts?.idempotencyKey,
        signal: opts?.signal,
      }),
    recordReceipt: (input, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.projectReceipts(input.projectId),
        data: input,
        idempotencyKey: input.idempotencyKey ?? opts?.idempotencyKey,
        signal: opts?.signal,
      }),
    recordCorrection: (input, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.projectLedger(input.projectId),
        data: { entryType: 'correction', ...input },
        idempotencyKey: opts?.idempotencyKey,
        signal: opts?.signal,
      }),
    listBids: (projectId, opts) =>
      apiRequest({
        method: 'GET',
        url: projectId ? ENDPOINTS.projectBids(projectId) : '/bids',
        signal: opts?.signal,
      }),
    submitBid: (input, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.projectBids(input.projectId),
        data: input,
        signal: opts?.signal,
      }),
    approveVendorSelection: (projectId, bidId, rationale, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.projectVendorSelection(projectId),
        data: { bidId, rationale },
        signal: opts?.signal,
      }),
    startWork: (projectId, opts) =>
      apiRequest({ method: 'POST', url: ENDPOINTS.projectStart(projectId), signal: opts?.signal }),
  },

  milestones: {
    list: (projectId, opts) =>
      apiRequest({
        method: 'GET',
        url: projectId ? ENDPOINTS.projectMilestones(projectId) : '/milestones',
        signal: opts?.signal,
      }),
    listEvidence: (milestoneId, opts) =>
      apiRequest({
        method: 'GET',
        url: milestoneId ? ENDPOINTS.milestoneEvidence(milestoneId) : '/evidence',
        signal: opts?.signal,
      }),
    uploadEvidence: (input, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.milestoneEvidence(input.milestoneId),
        data: input,
        signal: opts?.signal,
      }),
    markEvidencePrivacyReviewed: (evidenceId, reviewed, opts) =>
      apiRequest({
        method: 'PATCH',
        url: ENDPOINTS.evidencePrivacyReview(evidenceId),
        data: { reviewed },
        signal: opts?.signal,
      }),
    reviewEvidence: (milestoneId, decision, reason, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.milestoneReviews(milestoneId),
        data: { decision, reason },
        signal: opts?.signal,
      }),
    approveRelease: (milestoneId, reason, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.milestoneReleaseApprovals(milestoneId),
        data: { reason },
        idempotencyKey: opts?.idempotencyKey,
        signal: opts?.signal,
      }),
    recordDisbursement: (milestoneId, input, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.milestoneSettlements(milestoneId),
        data: input,
        idempotencyKey: input.idempotencyKey ?? opts?.idempotencyKey,
        signal: opts?.signal,
      }),
    completeProject: (projectId, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.projectComplete(projectId),
        signal: opts?.signal,
      }),
  },

  disputes: {
    list: (projectId, opts) =>
      apiRequest({
        method: 'GET',
        url: projectId ? ENDPOINTS.projectDisputes(projectId) : ENDPOINTS.disputes,
        signal: opts?.signal,
      }),
    submit: (input, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.projectDisputes(input.projectId),
        data: input,
        signal: opts?.signal,
      }),
    routeByGuardian: (disputeId, note, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.disputeRoute(disputeId),
        data: { note },
        signal: opts?.signal,
      }),
    resolveByCaptain: (disputeId, resolutionNote, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.disputeResolve(disputeId),
        data: { resolutionNote },
        signal: opts?.signal,
      }),
  },

  utilities: {
    list: (projectId, opts) =>
      apiRequest({
        method: 'GET',
        url: projectId ? ENDPOINTS.projectUtilities(projectId) : '/utility-checks',
        signal: opts?.signal,
      }),
    update: (input, opts) =>
      apiRequest({
        method: 'PUT',
        url: ENDPOINTS.projectUtilities(input.projectId),
        data: input,
        signal: opts?.signal,
      }),
    recordProceedReason: (projectId, reason, opts) =>
      apiRequest({
        method: 'POST',
        url: ENDPOINTS.projectUtilityProceed(projectId),
        data: { reason },
        signal: opts?.signal,
      }),
  },

  public: {
    getTransparencySnapshot: (opts) =>
      apiRequest({ method: 'GET', url: ENDPOINTS.publicTransparency, signal: opts?.signal }),
    getPublicProject: (id, opts) =>
      apiRequest({ method: 'GET', url: ENDPOINTS.publicProject(id), signal: opts?.signal }),
  },

  demo: {
    resetAll: () => Promise.reject(unavailableInRest('Demo reset')),
    loadCompletedWalkthrough: () => Promise.reject(unavailableInRest('Completed walkthrough snapshot')),
    setFailureSimulation: () => undefined,
    getFailureSimulation: () => false,
  },
};
