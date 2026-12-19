import {
  canTransitionIssue,
  canTransitionProject,
  computeProjectFinancials,
  isEligibleForArchive,
  tallyAdvisoryVotes,
} from '../../policies/governance';
import {
  canCaptainApproveForBlock,
  canConfirmIssue,
  canVoteOnIssueFunding,
  isVerifiedUser,
} from '../../policies/permissions';
import { buildPublicTransparencySnapshot, toPublicProject } from '../../utils/privacy';
import type {
  Approval,
  AuditEvent,
  Bid,
  BlockId,
  Confirmation,
  Decision,
  Dispute,
  Evidence,
  EvidenceType,
  Household,
  Issue,
  LedgerEntry,
  Project,
  Role,
  UserProfile,
  Vote,
} from '../../types';
import type { AppStateSnapshot, MohallaService, ServiceError } from '../contracts';
import {
  getFailureSimulation,
  loadSessionUserId,
  loadState,
  loadWalkthroughState,
  nowIso,
  resetDemoState,
  saveSessionUserId,
  saveState,
  setFailureSimulation,
} from './storage';

const LATENCY_MS = 40;

function makeId(prefix: string): string {
  const random =
    globalThis.crypto?.randomUUID?.().slice(0, 8) ??
    Math.random().toString(36).slice(2, 10);
  return `${prefix}-${random}`;
}

function makeError(message: string, status = 400, code = 'BAD_REQUEST'): ServiceError {
  const err = new Error(message) as ServiceError;
  err.status = status;
  err.code = code;
  return err;
}

async function simulateLatency(): Promise<void> {
  if (import.meta.env.MODE === 'test') {
    if (getFailureSimulation()) {
      throw makeError('Simulated network error. Your data was not modified.', 503, 'SIMULATED_FAILURE');
    }
    return;
  }
  await new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
  if (getFailureSimulation()) {
    throw makeError('Simulated network error. Your data was not modified.', 503, 'SIMULATED_FAILURE');
  }
}

function appendAudit(
  state: AppStateSnapshot,
  actor: { id: string; role: Role },
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
  reason?: string | null,
): void {
  const event: AuditEvent = {
    id: makeId('aud'),
    actorId: actor.id,
    actorRole: actor.role,
    action,
    entityType,
    entityId,
    summary,
    reason: reason ?? null,
    createdAt: nowIso(),
  };
  state.auditEvents.unshift(event);
}

function getActiveActor(state: AppStateSnapshot): UserProfile {
  const userId = loadSessionUserId();
  if (!userId) throw makeError('Please sign in to continue.', 401, 'UNAUTHORIZED');
  const user = state.users.find((u) => u.id === userId);
  if (!user) throw makeError('Session expired. Please sign in again.', 401, 'SESSION_EXPIRED');
  return user;
}

function requireVerified(user: UserProfile): void {
  if (!isVerifiedUser(user)) {
    throw makeError(
      'Your account must be verified by a Guardian before performing this action.',
      403,
      'ACCOUNT_UNVERIFIED',
    );
  }
}

function assertPositiveIntPkr(amount: number, label = 'Amount'): number {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw makeError(`${label} must be a positive whole PKR integer.`, 422, 'INVALID_AMOUNT');
  }
  return amount;
}

function distinctCaptainApprovals(
  state: AppStateSnapshot,
  targetType: Approval['targetType'],
  targetId: string,
  decision: 'approve' | 'reject' = 'approve',
): Approval[] {
  const matching = state.approvals.filter(
    (a) => a.targetType === targetType && a.targetId === targetId && a.decision === decision,
  );
  if (!state.policy.requireDistinctCaptainBlocks) {
    const seen = new Set<string>();
    return matching.filter((a) => {
      if (seen.has(a.captainId)) return false;
      seen.add(a.captainId);
      return true;
    });
  }
  const seenBlocks = new Set<string>();
  return matching.filter((a) => {
    if (seenBlocks.has(a.captainBlockId)) return false;
    seenBlocks.add(a.captainBlockId);
    return true;
  });
}

function syncProjectFundingUnlock(state: AppStateSnapshot, project: Project): void {
  if (project.status !== 'awaiting_funds') return;
  const entries = state.ledgerEntries.filter((e) => e.projectId === project.id);
  const fin = computeProjectFinancials(
    project.fundingGoalPkr,
    project.approvedBudgetPkr,
    entries,
    state.policy,
  );
  if (fin.biddingEligible && canTransitionProject(project.status, 'bidding')) {
    project.status = 'bidding';
    project.updatedAt = nowIso();
  }
}

export const mockService: MohallaService = {
  mode: 'mock',

  auth: {
    async getCurrentUser() {
      await simulateLatency();
      const state = loadState();
      const sessionId = loadSessionUserId();
      if (!sessionId) return null;
      return state.users.find((u) => u.id === sessionId) ?? null;
    },

    async loginDemo(userId) {
      await simulateLatency();
      const state = loadState();
      const user = state.users.find((u) => u.id === userId);
      if (!user) throw makeError('Demo account not found.', 404, 'NOT_FOUND');
      saveSessionUserId(user.id);
      return structuredClone(user);
    },

    async loginWithCredentials({ email, password }) {
      await simulateLatency();
      if (!email.trim() || !password) {
        throw makeError('Enter both email and password.', 422, 'VALIDATION_ERROR');
      }
      const state = loadState();
      const normalized = email.trim().toLowerCase();
      const user = state.users.find((u) => u.email.toLowerCase() === normalized);
      if (!user) {
        const pendingReq = state.requests.find((r) => r.email.toLowerCase() === normalized);
        if (pendingReq?.status === 'pending') {
          throw makeError(
            'Your registration request is still pending Guardian verification.',
            403,
            'PENDING_VERIFICATION',
          );
        }
        if (pendingReq?.status === 'rejected') {
          throw makeError(
            `Your registration request was rejected: ${pendingReq.rejectionReason || 'No reason provided.'}`,
            403,
            'ACCOUNT_REJECTED',
          );
        }
        throw makeError(
          'No demo account found for that email. Use the Demo Account Selector below.',
          401,
          'INVALID_CREDENTIALS',
        );
      }
      saveSessionUserId(user.id);
      return structuredClone(user);
    },

    async logout() {
      await simulateLatency();
      saveSessionUserId(null);
    },

    async listDemoAccounts() {
      await simulateLatency();
      const state = loadState();
      return structuredClone(state.users.filter((u) => u.isDemoAccount));
    },
  },

  registrations: {
    async list() {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'guardian') {
        throw makeError('Only Guardians can view registration requests.', 403, 'FORBIDDEN');
      }
      return structuredClone(state.requests);
    },

    async submit(input) {
      await simulateLatency();
      const state = loadState();
      // Never allow privileged self-registration
      if (input.type !== 'resident' && input.type !== 'vendor') {
        throw makeError('Only resident or vendor registration is allowed.', 403, 'FORBIDDEN');
      }
      const emailNorm = input.email.trim().toLowerCase();
      if (!emailNorm) throw makeError('Email is required.', 422, 'VALIDATION_ERROR');
      if (state.users.some((u) => u.email.toLowerCase() === emailNorm)) {
        throw makeError('An account with this email already exists.', 409, 'DUPLICATE_EMAIL');
      }
      if (
        state.requests.some(
          (r) => r.email.toLowerCase() === emailNorm && r.status !== 'rejected',
        )
      ) {
        throw makeError(
          'An active registration request already exists for this email.',
          409,
          'DUPLICATE_REQUEST',
        );
      }

      const record = {
        id: makeId('req'),
        type: input.type,
        name: input.name.trim(),
        contactPerson: input.contactPerson?.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        requestedBlockId: input.type === 'resident' ? input.requestedBlockId : undefined,
        householdInfo: input.type === 'resident' ? input.householdInfo?.trim() : undefined,
        businessName: input.type === 'vendor' ? input.businessName?.trim() || input.name.trim() : undefined,
        serviceCategory: input.type === 'vendor' ? input.serviceCategory?.trim() : undefined,
        experience: input.type === 'vendor' ? input.experience?.trim() : undefined,
        status: 'pending' as const,
        rejectionReason: null,
        createdAt: nowIso(),
        decidedAt: null,
        decidedBy: null,
        resultingUserId: null,
      };
      state.requests.unshift(record);
      appendAudit(
        state,
        { id: 'applicant', role: 'public' },
        'registration_submitted',
        'registration',
        record.id,
        `New ${record.type} registration request submitted (${record.name}).`,
      );
      saveState(state);
      return structuredClone(record);
    },

    async decide(requestId, input) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'guardian') {
        throw makeError('Only Guardians can approve or reject registration requests.', 403, 'FORBIDDEN');
      }
      const req = state.requests.find((r) => r.id === requestId);
      if (!req) throw makeError('Registration request not found.', 404, 'NOT_FOUND');
      if (req.status !== 'pending') {
        throw makeError('This registration request has already been decided.', 409, 'ALREADY_DECIDED');
      }
      if (input.status === 'rejected' && !input.reason?.trim()) {
        throw makeError('A rejection reason is required.', 422, 'REASON_REQUIRED');
      }

      let createdUser: UserProfile | null = null;
      if (input.status === 'approved') {
        let blockId: BlockId | null = null;
        let householdId: string | null = null;
        if (req.type === 'resident') {
          if (!input.blockId) {
            throw makeError('Select a verified block for this resident.', 422, 'BLOCK_REQUIRED');
          }
          const hhLabel = input.householdLabel?.trim();
          if (!hhLabel) {
            throw makeError('Enter a verified household label (e.g. D-07).', 422, 'HOUSEHOLD_REQUIRED');
          }
          blockId = input.blockId;
          let existingHh = state.households.find(
            (h) => h.blockId === blockId && h.label.toLowerCase() === hhLabel.toLowerCase(),
          );
          if (!existingHh) {
            existingHh = {
              id: makeId('hh'),
              label: hhLabel,
              blockId,
              verified: true,
              verifiedAt: nowIso(),
              verifiedBy: actor.id,
            };
            state.households.push(existingHh);
          } else {
            existingHh.verified = true;
            existingHh.verifiedAt = nowIso();
            existingHh.verifiedBy = actor.id;
          }
          householdId = existingHh.id;
        }

        createdUser = {
          id: makeId(req.type === 'resident' ? 'res' : 'ven'),
          name: req.name,
          email: req.email,
          phone: req.phone,
          role: req.type, // Strictly resident or vendor — never Captain/Guardian via self-reg
          blockId,
          householdId,
          verificationStatus: 'verified',
          businessName: req.businessName,
          serviceCategory: req.serviceCategory,
          experienceSummary: req.experience,
          isDemoAccount: true,
          createdAt: nowIso(),
        };
        state.users.push(createdUser);
      }

      req.status = input.status;
      req.rejectionReason = input.reason?.trim() || null;
      req.decidedAt = nowIso();
      req.decidedBy = actor.id;
      req.resultingUserId = createdUser?.id ?? null;

      appendAudit(
        state,
        actor,
        input.status === 'approved' ? 'registration_approved' : 'registration_rejected',
        'registration',
        req.id,
        `${req.type} registration ${input.status} for ${req.name}.`,
        input.reason?.trim() || null,
      );
      saveState(state);
      return { request: structuredClone(req), user: createdUser ? structuredClone(createdUser) : null };
    },
  },

  guardian: {
    async listUsers() {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'guardian') {
        throw makeError('Guardian access required.', 403, 'FORBIDDEN');
      }
      return structuredClone(state.users);
    },

    async assignUser(userId, input) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'guardian') {
        throw makeError('Only Guardians can modify roles and assignments.', 403, 'FORBIDDEN');
      }
      const target = state.users.find((u) => u.id === userId);
      if (!target) throw makeError('User not found.', 404, 'NOT_FOUND');
      target.role = input.role;
      target.blockId = input.blockId;
      target.householdId = input.householdId;
      if (input.verificationStatus) {
        target.verificationStatus = input.verificationStatus;
      }
      appendAudit(
        state,
        actor,
        'user_assignment_updated',
        'user',
        target.id,
        `Updated assignment for ${target.name} to ${target.role}${target.blockId ? ` (Block ${target.blockId})` : ''}.`,
      );
      saveState(state);
      return structuredClone(target);
    },

    async listBlocks() {
      await simulateLatency();
      return structuredClone(loadState().blocks);
    },

    async listHouseholds() {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'guardian' && actor.role !== 'captain') {
        throw makeError('Guardian or Captain access required.', 403, 'FORBIDDEN');
      }
      return structuredClone(state.households);
    },

    async createHousehold(input) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'guardian') {
        throw makeError('Only Guardians can create household records.', 403, 'FORBIDDEN');
      }
      const label = input.label.trim();
      if (!label) throw makeError('Household label is required.', 422, 'VALIDATION_ERROR');
      if (
        state.households.some(
          (h) => h.blockId === input.blockId && h.label.toLowerCase() === label.toLowerCase(),
        )
      ) {
        throw makeError('A household with that label already exists in this block.', 409, 'DUPLICATE');
      }
      const hh: Household = {
        id: makeId('hh'),
        label,
        blockId: input.blockId,
        verified: input.verified,
        verifiedAt: input.verified ? nowIso() : null,
        verifiedBy: input.verified ? actor.id : null,
      };
      state.households.push(hh);
      appendAudit(
        state,
        actor,
        'household_created',
        'household',
        hh.id,
        `Created household ${hh.label} in Block ${hh.blockId}.`,
      );
      saveState(state);
      return structuredClone(hh);
    },

    async verifyHousehold(householdId, verified) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'guardian') {
        throw makeError('Only Guardians can verify households.', 403, 'FORBIDDEN');
      }
      const hh = state.households.find((h) => h.id === householdId);
      if (!hh) throw makeError('Household not found.', 404, 'NOT_FOUND');
      hh.verified = verified;
      hh.verifiedAt = verified ? nowIso() : null;
      hh.verifiedBy = verified ? actor.id : null;
      appendAudit(
        state,
        actor,
        verified ? 'household_verified' : 'household_unverified',
        'household',
        hh.id,
        `Marked household ${hh.label} (Block ${hh.blockId}) as ${verified ? 'verified' : 'unverified'}.`,
      );
      saveState(state);
      return structuredClone(hh);
    },

    async listAuditEvents() {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'guardian' && actor.role !== 'captain') {
        throw makeError('Audit history is restricted to Guardians and Captains.', 403, 'FORBIDDEN');
      }
      return structuredClone(state.auditEvents);
    },

    async getPolicy() {
      await simulateLatency();
      return structuredClone(loadState().policy);
    },

    async updatePolicy(patch) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'guardian') {
        throw makeError('Only Guardians can adjust demo governance configuration.', 403, 'FORBIDDEN');
      }
      state.policy = { ...state.policy, ...patch };
      appendAudit(
        state,
        actor,
        'policy_updated',
        'policy',
        'governance',
        'Updated configurable demo governance parameters.',
      );
      saveState(state);
      return structuredClone(state.policy);
    },
  },

  issues: {
    async list() {
      await simulateLatency();
      return structuredClone(loadState().issues);
    },

    async get(issueId) {
      await simulateLatency();
      const issue = loadState().issues.find((i) => i.id === issueId) ?? null;
      return issue ? structuredClone(issue) : null;
    },

    async create(input) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'resident') {
        throw makeError('Only verified residents can submit new issue reports.', 403, 'FORBIDDEN');
      }
      requireVerified(actor);

      const nextNum = 101 + state.issues.length;
      const issue: Issue = {
        id: makeId('iss'),
        reference: `MF-ISS-${nextNum}`,
        title: input.title.trim(),
        description: input.description.trim(),
        category: input.category,
        blockId: input.blockId,
        reportedSeverity: input.reportedSeverity,
        officialSeverity: null,
        status: 'reported',
        lat: input.lat,
        lng: input.lng,
        locationNote: input.locationNote?.trim() || undefined,
        estimatedBudgetPkr:
          input.estimatedBudgetPkr && input.estimatedBudgetPkr > 0
            ? Math.trunc(input.estimatedBudgetPkr)
            : null,
        imageDataUrl: input.imageDataUrl ?? null,
        privacyReviewed: false,
        reporterId: actor.id,
        reporterHouseholdId: actor.householdId,
        safetyExceptionRecorded: false,
        emergencyReferralRecorded: false,
        emergencyReferralNote: null,
        deferredReason: null,
        rejectedReason: null,
        linkedProjectId: null,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      state.issues.unshift(issue);
      appendAudit(
        state,
        actor,
        'issue_reported',
        'issue',
        issue.id,
        `Reported ${issue.reference} (${issue.category}, Block ${issue.blockId}, ${issue.reportedSeverity}).`,
      );
      saveState(state);
      return structuredClone(issue);
    },

    async confirm(issueId) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      const issue = state.issues.find((i) => i.id === issueId);
      if (!issue) throw makeError('Issue not found.', 404, 'NOT_FOUND');
      if (issue.status !== 'reported' && issue.status !== 'confirmed') {
        throw makeError('This issue is no longer open for household confirmations.', 409, 'INVALID_STATE');
      }

      const check = canConfirmIssue(actor, issue);
      if (!check.allowed) {
        throw makeError(check.reason || 'Not eligible to confirm this issue.', 403, 'CONFIRMATION_DENIED');
      }

      const hh = state.households.find((h) => h.id === actor.householdId);
      if (!hh || !hh.verified) {
        throw makeError('Your household record is not verified.', 403, 'HOUSEHOLD_UNVERIFIED');
      }

      if (
        state.confirmations.some(
          (c) => c.issueId === issueId && c.householdId === actor.householdId,
        )
      ) {
        throw makeError(
          'Your household has already confirmed this issue (one confirmation per household).',
          409,
          'DUPLICATE_CONFIRMATION',
        );
      }

      const confirmation: Confirmation = {
        id: makeId('conf'),
        issueId,
        householdId: actor.householdId!,
        userId: actor.id,
        createdAt: nowIso(),
      };
      state.confirmations.push(confirmation);

      const count = state.confirmations.filter((c) => c.issueId === issueId).length;
      if (
        issue.status === 'reported' &&
        count >= state.policy.confirmationsRequired &&
        canTransitionIssue(issue.status, 'confirmed')
      ) {
        issue.status = 'confirmed';
        issue.updatedAt = nowIso();
      }

      appendAudit(
        state,
        actor,
        'issue_confirmed',
        'issue',
        issue.id,
        `Independent household ${hh.label} confirmed ${issue.reference} (${count}/${state.policy.confirmationsRequired}).`,
      );
      saveState(state);
      return structuredClone(confirmation);
    },

    async listConfirmations(issueId) {
      await simulateLatency();
      const all = loadState().confirmations;
      return structuredClone(issueId ? all.filter((c) => c.issueId === issueId) : all);
    },

    async assignSeverity(issueId, severity, reason) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain') {
        throw makeError('Only Captains can assign official severity.', 403, 'FORBIDDEN');
      }
      requireVerified(actor);
      const issue = state.issues.find((i) => i.id === issueId);
      if (!issue) throw makeError('Issue not found.', 404, 'NOT_FOUND');
      const trimmedReason = reason.trim();
      if (!trimmedReason) throw makeError('Provide a reason for assigning severity.', 422, 'REASON_REQUIRED');

      issue.officialSeverity = severity;
      issue.updatedAt = nowIso();

      const decision: Decision = {
        id: makeId('dec'),
        issueId,
        actorId: actor.id,
        actorRole: actor.role,
        action: 'assign_severity',
        reason: trimmedReason,
        assignedSeverity: severity,
        createdAt: nowIso(),
      };
      state.decisions.push(decision);
      appendAudit(
        state,
        actor,
        'severity_assigned',
        'issue',
        issue.id,
        `Assigned official severity ${severity} to ${issue.reference}.`,
        trimmedReason,
      );
      saveState(state);
      return structuredClone(issue);
    },

    async recordSafetyException(issueId, reason) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain') {
        throw makeError('Only Captains can record safety review exceptions.', 403, 'FORBIDDEN');
      }
      requireVerified(actor);
      const issue = state.issues.find((i) => i.id === issueId);
      if (!issue) throw makeError('Issue not found.', 404, 'NOT_FOUND');
      const trimmedReason = reason.trim();
      if (!trimmedReason) throw makeError('A documented reason is required for a safety exception.', 422, 'REASON_REQUIRED');
      if (issue.reportedSeverity !== 'Safety-Critical' && issue.officialSeverity !== 'Safety-Critical') {
        throw makeError('Safety exceptions apply only to Safety-Critical issues.', 409, 'NOT_SAFETY_CRITICAL');
      }
      if (!canTransitionIssue(issue.status, 'under_review')) {
        throw makeError('This issue cannot enter under review from its current state.', 409, 'INVALID_STATE');
      }

      issue.safetyExceptionRecorded = true;
      issue.status = 'under_review';
      issue.updatedAt = nowIso();
      state.decisions.push({
        id: makeId('dec'),
        issueId,
        actorId: actor.id,
        actorRole: actor.role,
        action: 'safety_exception',
        reason: trimmedReason,
        assignedSeverity: issue.officialSeverity,
        createdAt: nowIso(),
      });
      appendAudit(
        state,
        actor,
        'safety_exception_recorded',
        'issue',
        issue.id,
        `Recorded safety review exception for ${issue.reference}. Does not approve funding.`,
        trimmedReason,
      );
      saveState(state);
      return structuredClone(issue);
    },

    async recordEmergencyReferral(issueId, note) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain') {
        throw makeError('Only Captains can record emergency referrals.', 403, 'FORBIDDEN');
      }
      requireVerified(actor);
      const issue = state.issues.find((i) => i.id === issueId);
      if (!issue) throw makeError('Issue not found.', 404, 'NOT_FOUND');
      const trimmed = note.trim();
      if (!trimmed) throw makeError('Provide referral details.', 422, 'REASON_REQUIRED');
      issue.emergencyReferralRecorded = true;
      issue.emergencyReferralNote = trimmed;
      issue.updatedAt = nowIso();
      state.decisions.push({
        id: makeId('dec'),
        issueId,
        actorId: actor.id,
        actorRole: actor.role,
        action: 'emergency_referral',
        reason: trimmed,
        createdAt: nowIso(),
      });
      appendAudit(
        state,
        actor,
        'emergency_referral_recorded',
        'issue',
        issue.id,
        `Recorded manual emergency referral for ${issue.reference}.`,
        trimmed,
      );
      saveState(state);
      return structuredClone(issue);
    },

    async moveToReview(issueId, reason) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain') {
        throw makeError('Only Captains can move issues into review.', 403, 'FORBIDDEN');
      }
      requireVerified(actor);
      const issue = state.issues.find((i) => i.id === issueId);
      if (!issue) throw makeError('Issue not found.', 404, 'NOT_FOUND');
      const confCount = state.confirmations.filter((c) => c.issueId === issueId).length;
      const isSafety =
        issue.reportedSeverity === 'Safety-Critical' || issue.officialSeverity === 'Safety-Critical';
      if (confCount < state.policy.confirmationsRequired && !isSafety) {
        throw makeError(
          `Normal review requires ${state.policy.confirmationsRequired} independent household confirmations (currently ${confCount}).`,
          409,
          'INSUFFICIENT_CONFIRMATIONS',
        );
      }
      if (!canTransitionIssue(issue.status, 'under_review')) {
        throw makeError('Cannot transition issue to under review.', 409, 'INVALID_STATE');
      }
      issue.status = 'under_review';
      issue.updatedAt = nowIso();
      state.decisions.push({
        id: makeId('dec'),
        issueId,
        actorId: actor.id,
        actorRole: actor.role,
        action: 'move_to_review',
        reason: reason.trim() || 'Moved to committee review queue.',
        createdAt: nowIso(),
      });
      appendAudit(
        state,
        actor,
        'issue_moved_to_review',
        'issue',
        issue.id,
        `Moved ${issue.reference} to under_review.`,
        reason.trim() || null,
      );
      saveState(state);
      return structuredClone(issue);
    },

    async defer(issueId, reason) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain') {
        throw makeError('Only Captains can defer issues.', 403, 'FORBIDDEN');
      }
      const trimmed = reason.trim();
      if (!trimmed) throw makeError('A deferral reason is required.', 422, 'REASON_REQUIRED');
      const issue = state.issues.find((i) => i.id === issueId);
      if (!issue) throw makeError('Issue not found.', 404, 'NOT_FOUND');
      if (issue.status !== 'under_review' && issue.status !== 'confirmed') {
        throw makeError('Only confirmed or under-review issues can be deferred.', 409, 'INVALID_STATE');
      }
      issue.deferredReason = trimmed;
      issue.status = 'under_review';
      issue.updatedAt = nowIso();
      state.decisions.push({
        id: makeId('dec'),
        issueId,
        actorId: actor.id,
        actorRole: actor.role,
        action: 'defer',
        reason: trimmed,
        createdAt: nowIso(),
      });
      appendAudit(
        state,
        actor,
        'issue_deferred',
        'issue',
        issue.id,
        `Deferred ${issue.reference} (remains in review state).`,
        trimmed,
      );
      saveState(state);
      return structuredClone(issue);
    },

    async reject(issueId, reason) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain') {
        throw makeError('Only Captains can reject issues.', 403, 'FORBIDDEN');
      }
      const trimmed = reason.trim();
      if (!trimmed) throw makeError('A rejection reason is required.', 422, 'REASON_REQUIRED');
      const issue = state.issues.find((i) => i.id === issueId);
      if (!issue) throw makeError('Issue not found.', 404, 'NOT_FOUND');
      if (!canTransitionIssue(issue.status, 'rejected')) {
        throw makeError('This issue cannot be rejected from its current state.', 409, 'INVALID_STATE');
      }
      issue.status = 'rejected';
      issue.rejectedReason = trimmed;
      issue.updatedAt = nowIso();
      state.decisions.push({
        id: makeId('dec'),
        issueId,
        actorId: actor.id,
        actorRole: actor.role,
        action: 'reject',
        reason: trimmed,
        createdAt: nowIso(),
      });
      appendAudit(
        state,
        actor,
        'issue_rejected',
        'issue',
        issue.id,
        `Rejected ${issue.reference}.`,
        trimmed,
      );
      saveState(state);
      return structuredClone(issue);
    },

    async archiveStale(issueId) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain' && actor.role !== 'guardian') {
        throw makeError('Only Captains or Guardians can archive eligible stale issues.', 403, 'FORBIDDEN');
      }
      const issue = state.issues.find((i) => i.id === issueId);
      if (!issue) throw makeError('Issue not found.', 404, 'NOT_FOUND');
      if (!isEligibleForArchive(issue, nowIso(), state.policy)) {
        throw makeError(
          `Only non-critical unconfirmed issues older than ${state.policy.archiveAfterDays} days can be archived.`,
          409,
          'NOT_ELIGIBLE_FOR_ARCHIVE',
        );
      }
      issue.status = 'archived';
      issue.updatedAt = nowIso();
      state.decisions.push({
        id: makeId('dec'),
        issueId,
        actorId: actor.id,
        actorRole: actor.role,
        action: 'archive',
        reason: `Unconfirmed non-critical issue exceeded ${state.policy.archiveAfterDays}-day archival window.`,
        createdAt: nowIso(),
      });
      appendAudit(
        state,
        actor,
        'issue_archived',
        'issue',
        issue.id,
        `Archived stale issue ${issue.reference}.`,
      );
      saveState(state);
      return structuredClone(issue);
    },

    async castVote(issueId, choice) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      const issue = state.issues.find((i) => i.id === issueId);
      if (!issue) throw makeError('Issue not found.', 404, 'NOT_FOUND');
      if (issue.status !== 'confirmed' && issue.status !== 'under_review') {
        throw makeError('Voting is only open for confirmed or under-review issues.', 409, 'INVALID_STATE');
      }
      const eligibility = canVoteOnIssueFunding(actor, issue);
      if (!eligibility.allowed) {
        throw makeError(eligibility.reason || 'Not eligible to vote on this issue.', 403, 'VOTE_INELIGIBLE');
      }
      if (state.votes.some((v) => v.issueId === issueId && v.userId === actor.id)) {
        throw makeError('You have already cast your ballot for this issue.', 409, 'DUPLICATE_VOTE');
      }

      const vote: Vote = {
        id: makeId('vote'),
        issueId,
        userId: actor.id,
        blockId: actor.blockId!,
        choice,
        createdAt: nowIso(),
      };
      state.votes.push(vote);
      appendAudit(
        state,
        actor,
        'funding_vote_cast',
        'issue',
        issue.id,
        `Advisory ballot recorded for ${issue.reference} from Block ${actor.blockId}.`,
      );
      saveState(state);
      return structuredClone(vote);
    },

    async listVotes(issueId) {
      await simulateLatency();
      const all = loadState().votes;
      return structuredClone(issueId ? all.filter((v) => v.issueId === issueId) : all);
    },

    async approveFunding(issueId, reason) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      const issue = state.issues.find((i) => i.id === issueId);
      if (!issue) throw makeError('Issue not found.', 404, 'NOT_FOUND');
      if (issue.status === 'approved' || issue.linkedProjectId) {
        throw makeError(
          'This issue is already approved and linked to a project.',
          409,
          'DUPLICATE_PROJECT',
        );
      }
      if (issue.status !== 'confirmed' && issue.status !== 'under_review') {
        throw makeError('Only confirmed or under-review issues can receive funding approval.', 409, 'INVALID_STATE');
      }

      const eligibility = canCaptainApproveForBlock(actor, issue.blockId);
      if (!eligibility.allowed) {
        throw makeError(eligibility.reason || 'Captain conflict of interest.', 403, 'CONFLICT_OF_INTEREST');
      }
      const trimmedReason = reason.trim();
      if (!trimmedReason) {
        throw makeError('A written approval reason is required.', 422, 'REASON_REQUIRED');
      }

      // Check advisory vote tally
      const issueVotes = state.votes.filter((v) => v.issueId === issueId);
      const tally = tallyAdvisoryVotes(issueVotes, state.policy);
      if (!tally.passesAdvisoryMajority) {
        throw makeError(
          tally.isTie
            ? 'Advisory vote is tied — a strict majority is required before funding approval.'
            : `Advisory voting requires at least ${state.policy.minResidentVotesForMajority} valid ballots with a strict Yes majority (currently ${tally.yes} Yes / ${tally.no} No).`,
          409,
          'VOTE_NOT_PASSED',
        );
      }

      // Prevent duplicate Captain or duplicate block approval
      const existing = state.approvals.filter(
        (a) => a.targetType === 'issue_funding' && a.targetId === issueId,
      );
      if (existing.some((a) => a.captainId === actor.id)) {
        throw makeError('You have already recorded your funding approval for this issue.', 409, 'DUPLICATE_APPROVAL');
      }
      if (
        state.policy.requireDistinctCaptainBlocks &&
        existing.some((a) => a.captainBlockId === actor.blockId)
      ) {
        throw makeError(
          `Another Captain from Block ${actor.blockId} has already approved this issue. Approvals must come from distinct blocks.`,
          409,
          'DUPLICATE_BLOCK_APPROVAL',
        );
      }

      const approval: Approval = {
        id: makeId('app'),
        targetType: 'issue_funding',
        targetId: issueId,
        captainId: actor.id,
        captainBlockId: actor.blockId!,
        decision: 'approve',
        reason: trimmedReason,
        createdAt: nowIso(),
      };
      state.approvals.push(approval);

      const distinct = distinctCaptainApprovals(state, 'issue_funding', issueId, 'approve');
      let createdProject: Project | null = null;

      if (distinct.length >= state.policy.requiredCaptainApprovals) {
        // Atomic conversion to exactly ONE project
        const existingProject = state.projects.find((p) => p.issueId === issueId);
        if (!existingProject) {
          const budget = issue.estimatedBudgetPkr && issue.estimatedBudgetPkr > 0
            ? Math.trunc(issue.estimatedBudgetPkr)
            : 50000;
          const nextProjNum = 201 + state.projects.length;
          createdProject = {
            id: makeId('proj'),
            reference: `MF-PRJ-${nextProjNum}`,
            issueId: issue.id,
            title: issue.title,
            description: issue.description,
            category: issue.category,
            blockId: issue.blockId,
            approvedBudgetPkr: budget,
            fundingGoalPkr: budget,
            status: 'awaiting_funds',
            previousStatusBeforeDispute: null,
            selectedVendorId: null,
            selectedBidId: null,
            selectionRationale: null,
            createdAt: nowIso(),
            updatedAt: nowIso(),
            completedAt: null,
          };
          state.projects.unshift(createdProject);
          state.milestones.push({
            id: makeId('ms'),
            projectId: createdProject.id,
            sequence: 1,
            title: `Complete ${issue.category.toLowerCase()} repair milestone`,
            description: 'Single MVP milestone covering full scope and before/during/after evidence.',
            amountPkr: budget,
            status: 'pending_evidence',
            createdAt: nowIso(),
            updatedAt: nowIso(),
          });
          issue.status = 'approved';
          issue.linkedProjectId = createdProject.id;
          issue.updatedAt = nowIso();
        }
      }

      state.decisions.push({
        id: makeId('dec'),
        issueId,
        actorId: actor.id,
        actorRole: actor.role,
        action: 'approve_funding',
        reason: createdProject
          ? `${trimmedReason} (Approval ${distinct.length}/${state.policy.requiredCaptainApprovals} — Created ${createdProject.reference})`
          : `${trimmedReason} (Approval ${distinct.length}/${state.policy.requiredCaptainApprovals})`,
        createdAt: nowIso(),
      });
      appendAudit(
        state,
        actor,
        'funding_approved',
        'issue',
        issue.id,
        `Captain from Block ${actor.blockId} approved funding for ${issue.reference} (${distinct.length}/${state.policy.requiredCaptainApprovals}).`,
        trimmedReason,
      );
      saveState(state);
      return {
        approval: structuredClone(approval),
        issue: structuredClone(issue),
        project: createdProject ? structuredClone(createdProject) : null,
      };
    },

    async listDecisions(issueId) {
      await simulateLatency();
      const all = loadState().decisions;
      return structuredClone(issueId ? all.filter((d) => d.issueId === issueId) : all);
    },

    async listApprovals(targetType, targetId) {
      await simulateLatency();
      let all = loadState().approvals;
      if (targetType) all = all.filter((a) => a.targetType === targetType);
      if (targetId) all = all.filter((a) => a.targetId === targetId);
      return structuredClone(all);
    },
  },

  projects: {
    async list() {
      await simulateLatency();
      return structuredClone(loadState().projects);
    },

    async get(projectId) {
      await simulateLatency();
      const p = loadState().projects.find((x) => x.id === projectId) ?? null;
      return p ? structuredClone(p) : null;
    },

    async listLedger(projectId) {
      await simulateLatency();
      const all = loadState().ledgerEntries;
      return structuredClone(projectId ? all.filter((e) => e.projectId === projectId) : all);
    },

    async recordPledge(input) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'resident') {
        throw makeError('Only verified residents can record pledges.', 403, 'FORBIDDEN');
      }
      requireVerified(actor);
      const project = state.projects.find((p) => p.id === input.projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');
      if (project.status === 'completed') {
        throw makeError('Cannot pledge to a completed project.', 409, 'PROJECT_COMPLETED');
      }
      const amount = assertPositiveIntPkr(input.amountPkr, 'Pledge amount');

      const entry: LedgerEntry = {
        id: makeId('led'),
        projectId: project.id,
        entryType: 'pledge',
        sourceType: 'citizen',
        amountPkr: amount,
        relatedEntryId: null,
        donorUserId: actor.id,
        donorDisplayName: actor.name,
        anonymousPublic: Boolean(input.anonymousPublic),
        actorId: actor.id,
        privateReceiptRef: null,
        publicDescription: 'Resident pledge awaiting receipt confirmation.',
        isSimulated: true,
        createdAt: nowIso(),
      };
      // Append-only: never mutate previous entries; pledges do NOT increase confirmed funds!
      state.ledgerEntries.push(entry);
      appendAudit(
        state,
        actor,
        'pledge_recorded',
        'ledger',
        entry.id,
        `Recorded simulated pledge of Rs. ${amount} for ${project.reference}. Confirmed balance unchanged.`,
      );
      saveState(state);
      return structuredClone(entry);
    },

    async recordReceipt(input) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain') {
        throw makeError('Only authorized Captains can record simulated receipts.', 403, 'FORBIDDEN');
      }
      requireVerified(actor);
      const project = state.projects.find((p) => p.id === input.projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');
      const amount = assertPositiveIntPkr(input.amountPkr, 'Receipt amount');
      const ref = input.privateReceiptRef.trim();
      if (!ref) throw makeError('A fictional receipt reference is required.', 422, 'REF_REQUIRED');

      if (input.idempotencyKey) {
        const dup = state.ledgerEntries.find((e) => e.idempotencyKey === input.idempotencyKey);
        if (dup) return structuredClone(dup);
      }

      // Prevent duplicate receipt reference
      if (
        state.ledgerEntries.some(
          (e) =>
            e.entryType === 'verified_receipt' &&
            e.privateReceiptRef?.toLowerCase() === ref.toLowerCase(),
        )
      ) {
        throw makeError(
          'A simulated receipt with this reference has already been recorded.',
          409,
          'DUPLICATE_RECEIPT',
        );
      }

      // Prevent matching the same pledge twice
      if (input.relatedPledgeId) {
        const pledge = state.ledgerEntries.find(
          (e) =>
            e.id === input.relatedPledgeId &&
            e.projectId === project.id &&
            e.entryType === 'pledge',
        );
        if (!pledge) throw makeError('Referenced pledge not found.', 404, 'PLEDGE_NOT_FOUND');
        const alreadyMatched = state.ledgerEntries.some(
          (e) => e.entryType === 'verified_receipt' && e.relatedEntryId === pledge.id,
        );
        if (alreadyMatched) {
          throw makeError(
            'This pledge already has a matched verified receipt.',
            409,
            'PLEDGE_ALREADY_MATCHED',
          );
        }
      }

      const entry: LedgerEntry = {
        id: makeId('led'),
        projectId: project.id,
        entryType: 'verified_receipt',
        sourceType: input.sourceType,
        amountPkr: amount,
        relatedEntryId: input.relatedPledgeId || null,
        donorUserId: null,
        donorDisplayName: input.sourceType === 'csr' ? 'Manual CSR Record (Simulated)' : null,
        anonymousPublic: false,
        actorId: actor.id,
        privateReceiptRef: ref,
        privateReceiptNote: input.privateReceiptNote?.trim() || null,
        publicDescription: input.publicDescription.trim() || 'Simulated verified receipt.',
        isSimulated: true,
        idempotencyKey: input.idempotencyKey || null,
        createdAt: nowIso(),
      };
      state.ledgerEntries.push(entry);
      syncProjectFundingUnlock(state, project);

      appendAudit(
        state,
        actor,
        'receipt_recorded',
        'ledger',
        entry.id,
        `Recorded simulated ${input.sourceType} receipt of Rs. ${amount} for ${project.reference}.`,
      );
      saveState(state);
      return structuredClone(entry);
    },

    async recordCorrection(input) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain') {
        throw makeError('Only Captains can record ledger corrections.', 403, 'FORBIDDEN');
      }
      const project = state.projects.find((p) => p.id === input.projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');
      const original = state.ledgerEntries.find(
        (e) => e.id === input.originalEntryId && e.projectId === project.id,
      );
      if (!original) {
        throw makeError('Original ledger entry not found on this project.', 404, 'NOT_FOUND');
      }
      if (!Number.isSafeInteger(input.amountPkr) || input.amountPkr === 0) {
        throw makeError('Correction amount must be a non-zero whole PKR integer.', 422, 'INVALID_AMOUNT');
      }
      if (!input.reason.trim()) {
        throw makeError('A correction reason is required.', 422, 'REASON_REQUIRED');
      }

      // Guard against negative resulting recorded balance
      const previewEntries: LedgerEntry[] = [
        ...state.ledgerEntries.filter((e) => e.projectId === project.id),
        {
          id: 'preview',
          projectId: project.id,
          entryType: 'correction',
          sourceType: original.sourceType,
          amountPkr: input.amountPkr,
          relatedEntryId: original.id,
          actorId: actor.id,
          publicDescription: input.publicDescription.trim(),
          isSimulated: true,
          createdAt: nowIso(),
        },
      ];
      const nextFin = computeProjectFinancials(
        project.fundingGoalPkr,
        project.approvedBudgetPkr,
        previewEntries,
        state.policy,
      );
      if (nextFin.receiptConfirmedPkr < nextFin.disbursedPkr) {
        throw makeError(
          'Correction would cause confirmed funds to fall below already disbursed amount.',
          409,
          'NEGATIVE_BALANCE',
        );
      }

      const entry: LedgerEntry = {
        id: makeId('led'),
        projectId: project.id,
        entryType: 'correction',
        sourceType: original.sourceType,
        amountPkr: input.amountPkr,
        relatedEntryId: original.id,
        actorId: actor.id,
        publicDescription: `${input.publicDescription.trim()} (Ref: ${original.id})`,
        isSimulated: true,
        createdAt: nowIso(),
      };
      state.ledgerEntries.push(entry);
      appendAudit(
        state,
        actor,
        'ledger_correction_recorded',
        'ledger',
        entry.id,
        `Recorded append-only correction (${input.amountPkr} PKR) referencing ${original.id}.`,
        input.reason.trim(),
      );
      saveState(state);
      return structuredClone(entry);
    },

    async listBids(projectId) {
      await simulateLatency();
      const all = loadState().bids;
      return structuredClone(projectId ? all.filter((b) => b.projectId === projectId) : all);
    },

    async submitBid(input) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'vendor') {
        throw makeError('Only verified vendors can submit bids.', 403, 'FORBIDDEN');
      }
      requireVerified(actor);
      const project = state.projects.find((p) => p.id === input.projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');

      const entries = state.ledgerEntries.filter((e) => e.projectId === project.id);
      const fin = computeProjectFinancials(
        project.fundingGoalPkr,
        project.approvedBudgetPkr,
        entries,
        state.policy,
      );
      if (!fin.biddingEligible) {
        throw makeError(
          `Bidding is locked until receipt-confirmed funding reaches ${state.policy.biddingThresholdPercent}% (Rs. ${fin.biddingThresholdPkr.toLocaleString('en-PK')}). Currently Rs. ${fin.receiptConfirmedPkr.toLocaleString('en-PK')}. Pledges alone do not unlock bidding.`,
          409,
          'BIDDING_LOCKED',
        );
      }
      if (project.status !== 'bidding') {
        throw makeError('This project is not currently accepting bids.', 409, 'BIDDING_CLOSED');
      }
      if (project.selectedVendorId) {
        throw makeError('A vendor has already been selected for this project.', 409, 'VENDOR_ALREADY_SELECTED');
      }
      const price = assertPositiveIntPkr(input.pricePkr, 'Bid price');
      if (!Number.isSafeInteger(input.durationDays) || input.durationDays < 1) {
        throw makeError('Estimated completion duration must be at least 1 day.', 422, 'INVALID_DURATION');
      }
      if (
        state.bids.some((b) => b.projectId === project.id && b.vendorId === actor.id)
      ) {
        throw makeError('You have already submitted a bid for this project.', 409, 'DUPLICATE_BID');
      }

      const bid: Bid = {
        id: makeId('bid'),
        projectId: project.id,
        vendorId: actor.id,
        vendorPublicName: actor.businessName || actor.name,
        pricePkr: price,
        durationDays: input.durationDays,
        proposal: input.proposal.trim(),
        supportingNote: input.supportingNote?.trim(),
        status: 'submitted',
        createdAt: nowIso(),
      };
      state.bids.push(bid);
      appendAudit(
        state,
        actor,
        'bid_submitted',
        'bid',
        bid.id,
        `${bid.vendorPublicName} submitted bid of Rs. ${price} (${bid.durationDays} days) for ${project.reference}.`,
      );
      saveState(state);
      return structuredClone(bid);
    },

    async approveVendorSelection(projectId, bidId, rationale) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      const project = state.projects.find((p) => p.id === projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');
      const bid = state.bids.find((b) => b.id === bidId && b.projectId === projectId);
      if (!bid) throw makeError('Bid not found for this project.', 404, 'NOT_FOUND');
      if (project.selectedVendorId) {
        throw makeError('A vendor has already been selected for this project.', 409, 'VENDOR_ALREADY_SELECTED');
      }
      if (project.status !== 'bidding') {
        throw makeError('Project must be in bidding state to select a vendor.', 409, 'INVALID_STATE');
      }

      const eligibility = canCaptainApproveForBlock(actor, project.blockId);
      if (!eligibility.allowed) {
        throw makeError(eligibility.reason || 'Captain conflict of interest.', 403, 'CONFLICT_OF_INTEREST');
      }
      const trimmedRationale = rationale.trim();
      if (!trimmedRationale) {
        throw makeError('A written selection rationale is required.', 422, 'REASON_REQUIRED');
      }

      // Affordability check against receipt-confirmed balance
      const entries = state.ledgerEntries.filter((e) => e.projectId === project.id);
      const fin = computeProjectFinancials(
        project.fundingGoalPkr,
        project.approvedBudgetPkr,
        entries,
        state.policy,
      );
      if (bid.pricePkr > fin.availableBalancePkr) {
        throw makeError(
          `Cannot commit Rs. ${bid.pricePkr.toLocaleString('en-PK')} — only Rs. ${fin.availableBalancePkr.toLocaleString('en-PK')} in receipt-confirmed funds is available.`,
          409,
          'INSUFFICIENT_CONFIRMED_FUNDS',
        );
      }

      const existing = state.approvals.filter(
        (a) => a.targetType === 'vendor_selection' && a.targetId === `${projectId}:${bidId}`,
      );
      if (existing.some((a) => a.captainId === actor.id)) {
        throw makeError('You have already approved this vendor selection.', 409, 'DUPLICATE_APPROVAL');
      }
      if (
        state.policy.requireDistinctCaptainBlocks &&
        existing.some((a) => a.captainBlockId === actor.blockId)
      ) {
        throw makeError(
          `Another Captain from Block ${actor.blockId} has already approved this bid.`,
          409,
          'DUPLICATE_BLOCK_APPROVAL',
        );
      }

      const approval: Approval = {
        id: makeId('app'),
        targetType: 'vendor_selection',
        targetId: `${projectId}:${bidId}`,
        captainId: actor.id,
        captainBlockId: actor.blockId!,
        decision: 'approve',
        reason: trimmedRationale,
        createdAt: nowIso(),
      };
      state.approvals.push(approval);

      const distinct = distinctCaptainApprovals(
        state,
        'vendor_selection',
        `${projectId}:${bidId}`,
        'approve',
      );
      if (distinct.length >= state.policy.requiredCaptainApprovals) {
        project.selectedVendorId = bid.vendorId;
        project.selectedBidId = bid.id;
        project.selectionRationale = trimmedRationale;
        project.status = 'vendor_selected';
        project.updatedAt = nowIso();
        for (const b of state.bids.filter((x) => x.projectId === projectId)) {
          b.status = b.id === bid.id ? 'selected' : 'not_selected';
        }
        const milestone = state.milestones.find((m) => m.projectId === projectId);
        if (milestone) {
          milestone.amountPkr = bid.pricePkr;
          milestone.updatedAt = nowIso();
        }
      }

      appendAudit(
        state,
        actor,
        'vendor_selection_approved',
        'project',
        project.id,
        `Captain (Block ${actor.blockId}) approved ${bid.vendorPublicName} for ${project.reference} (${distinct.length}/${state.policy.requiredCaptainApprovals}).`,
        trimmedRationale,
      );
      saveState(state);
      return { approval: structuredClone(approval), project: structuredClone(project) };
    },

    async startWork(projectId) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      const project = state.projects.find((p) => p.id === projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');
      if (actor.role !== 'captain' && actor.id !== project.selectedVendorId) {
        throw makeError('Only the assigned vendor or an authorized Captain can start work.', 403, 'FORBIDDEN');
      }
      if (project.status !== 'vendor_selected') {
        throw makeError('Work can start only after a vendor is selected.', 409, 'INVALID_STATE');
      }
      project.status = 'in_progress';
      project.updatedAt = nowIso();
      appendAudit(
        state,
        actor,
        'project_work_started',
        'project',
        project.id,
        `Started repair work on ${project.reference}.`,
      );
      saveState(state);
      return structuredClone(project);
    },
  },

  milestones: {
    async list(projectId) {
      await simulateLatency();
      const all = loadState().milestones;
      return structuredClone(projectId ? all.filter((m) => m.projectId === projectId) : all);
    },

    async listEvidence(milestoneId) {
      await simulateLatency();
      const all = loadState().evidence;
      return structuredClone(milestoneId ? all.filter((e) => e.milestoneId === milestoneId) : all);
    },

    async uploadEvidence(input) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'vendor') {
        throw makeError('Only the assigned vendor can upload work diary evidence.', 403, 'FORBIDDEN');
      }
      const milestone = state.milestones.find((m) => m.id === input.milestoneId);
      if (!milestone) throw makeError('Milestone not found.', 404, 'NOT_FOUND');
      const project = state.projects.find((p) => p.id === milestone.projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');
      if (project.selectedVendorId !== actor.id) {
        throw makeError(
          'You cannot upload evidence for a project assigned to another vendor.',
          403,
          'UNASSIGNED_VENDOR',
        );
      }
      if (project.status === 'completed' || project.status === 'release_approved') {
        throw makeError('Cannot modify evidence after release approval.', 409, 'INVALID_STATE');
      }

      const prevCount = state.evidence.filter(
        (e) => e.milestoneId === milestone.id && e.type === input.type,
      ).length;
      const ev: Evidence = {
        id: makeId('ev'),
        milestoneId: milestone.id,
        projectId: project.id,
        vendorId: actor.id,
        type: input.type,
        imageDataUrl: input.imageDataUrl,
        description: input.description.trim() || `${input.type} work photo`,
        captureDate: input.captureDate || null,
        captureLocation: input.captureLocation?.trim() || null,
        revision: prevCount + 1,
        privacyReviewed: false,
        createdAt: nowIso(),
      };
      state.evidence.push(ev);

      if (project.status === 'vendor_selected') {
        project.status = 'in_progress';
      }
      const presentTypes = new Set(
        state.evidence.filter((e) => e.milestoneId === milestone.id).map((e) => e.type),
      );
      if (
        presentTypes.has('before') &&
        presentTypes.has('during') &&
        presentTypes.has('after') &&
        project.status !== 'disputed'
      ) {
        milestone.status = 'evidence_submitted';
        project.status = 'evidence_submitted';
      }
      milestone.updatedAt = nowIso();
      project.updatedAt = nowIso();

      appendAudit(
        state,
        actor,
        'evidence_uploaded',
        'evidence',
        ev.id,
        `Uploaded ${ev.type} evidence (rev ${ev.revision}) for ${project.reference}.`,
      );
      saveState(state);
      return structuredClone(ev);
    },

    async markEvidencePrivacyReviewed(evidenceId, reviewed) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain' && actor.role !== 'guardian') {
        throw makeError('Only Captains or Guardians can mark evidence privacy-reviewed.', 403, 'FORBIDDEN');
      }
      const ev = state.evidence.find((e) => e.id === evidenceId);
      if (!ev) throw makeError('Evidence not found.', 404, 'NOT_FOUND');
      ev.privacyReviewed = reviewed;
      appendAudit(
        state,
        actor,
        'evidence_privacy_reviewed',
        'evidence',
        ev.id,
        `Marked evidence ${ev.id} privacyReviewed=${String(reviewed)}.`,
      );
      saveState(state);
      return structuredClone(ev);
    },

    async reviewEvidence(milestoneId, decision, reason) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      const milestone = state.milestones.find((m) => m.id === milestoneId);
      if (!milestone) throw makeError('Milestone not found.', 404, 'NOT_FOUND');
      const project = state.projects.find((p) => p.id === milestone.projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');
      if (actor.role === 'vendor') {
        throw makeError('Vendors cannot approve or review their own evidence.', 403, 'FORBIDDEN');
      }
      const eligibility = canCaptainApproveForBlock(actor, project.blockId);
      if (!eligibility.allowed) {
        throw makeError(eligibility.reason || 'Captain conflict of interest.', 403, 'CONFLICT_OF_INTEREST');
      }
      const trimmedReason = reason.trim();
      if (!trimmedReason) throw makeError('A review reason is required.', 422, 'REASON_REQUIRED');

      const types = new Set<EvidenceType>(
        state.evidence.filter((e) => e.milestoneId === milestone.id).map((e) => e.type),
      );
      if (
        decision === 'approve' &&
        state.policy.requireAllThreeEvidenceTypes &&
        (!types.has('before') || !types.has('during') || !types.has('after'))
      ) {
        throw makeError(
          'All three evidence categories (before, during, after) are required before approval.',
          409,
          'MISSING_EVIDENCE',
        );
      }

      const existing = state.approvals.filter(
        (a) => a.targetType === 'evidence_review' && a.targetId === milestone.id && a.decision === decision,
      );
      if (existing.some((a) => a.captainId === actor.id)) {
        throw makeError('You have already recorded this evidence review.', 409, 'DUPLICATE_APPROVAL');
      }
      if (
        decision === 'approve' &&
        state.policy.requireDistinctCaptainBlocks &&
        existing.some((a) => a.captainBlockId === actor.blockId)
      ) {
        throw makeError(
          `Another Captain from Block ${actor.blockId} has already approved this evidence.`,
          409,
          'DUPLICATE_BLOCK_APPROVAL',
        );
      }

      const approval: Approval = {
        id: makeId('app'),
        targetType: 'evidence_review',
        targetId: milestone.id,
        captainId: actor.id,
        captainBlockId: actor.blockId!,
        decision,
        reason: trimmedReason,
        createdAt: nowIso(),
      };
      state.approvals.push(approval);

      if (decision === 'reject') {
        milestone.status = 'evidence_rejected';
        if (project.status !== 'disputed') project.status = 'in_progress';
      } else {
        const distinct = distinctCaptainApprovals(state, 'evidence_review', milestone.id, 'approve');
        if (distinct.length >= state.policy.requiredCaptainApprovals) {
          milestone.status = 'evidence_approved';
        }
      }
      milestone.updatedAt = nowIso();
      project.updatedAt = nowIso();

      appendAudit(
        state,
        actor,
        decision === 'approve' ? 'evidence_approved' : 'evidence_rejected',
        'milestone',
        milestone.id,
        `Captain (Block ${actor.blockId}) ${decision}d evidence for ${project.reference}.`,
        trimmedReason,
      );
      saveState(state);
      return {
        approval: structuredClone(approval),
        milestone: structuredClone(milestone),
        project: structuredClone(project),
      };
    },

    async approveRelease(milestoneId, reason) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      const milestone = state.milestones.find((m) => m.id === milestoneId);
      if (!milestone) throw makeError('Milestone not found.', 404, 'NOT_FOUND');
      const project = state.projects.find((p) => p.id === milestone.projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');

      const eligibility = canCaptainApproveForBlock(actor, project.blockId);
      if (!eligibility.allowed) {
        throw makeError(eligibility.reason || 'Captain conflict of interest.', 403, 'CONFLICT_OF_INTEREST');
      }
      if (project.status === 'disputed' || state.disputes.some((d) => d.projectId === project.id && d.status !== 'resolved')) {
        throw makeError('Open dispute freezes all release approvals.', 409, 'DISPUTE_OPEN');
      }
      if (!project.selectedVendorId) {
        throw makeError('No vendor is assigned to this project.', 409, 'NO_VENDOR');
      }
      if (milestone.status === 'release_approved' || milestone.status === 'settled') {
        throw makeError('Release has already been approved for this milestone.', 409, 'DUPLICATE_RELEASE');
      }
      if (milestone.status !== 'evidence_approved') {
        throw makeError(
          'Milestone evidence must receive two independent Captain approvals before release approval.',
          409,
          'EVIDENCE_NOT_APPROVED',
        );
      }

      const entries = state.ledgerEntries.filter((e) => e.projectId === project.id);
      const fin = computeProjectFinancials(
        project.fundingGoalPkr,
        project.approvedBudgetPkr,
        entries,
        state.policy,
      );
      if (milestone.amountPkr > fin.availableBalancePkr) {
        throw makeError(
          `Insufficient recorded balance (Rs. ${fin.availableBalancePkr.toLocaleString('en-PK')} available, Rs. ${milestone.amountPkr.toLocaleString('en-PK')} required).`,
          409,
          'INSUFFICIENT_FUNDS',
        );
      }

      const trimmedReason = reason.trim();
      if (!trimmedReason) throw makeError('A release approval reason is required.', 422, 'REASON_REQUIRED');

      const existing = state.approvals.filter(
        (a) => a.targetType === 'release_approval' && a.targetId === milestone.id && a.decision === 'approve',
      );
      if (existing.some((a) => a.captainId === actor.id)) {
        throw makeError('You have already approved this milestone release.', 409, 'DUPLICATE_APPROVAL');
      }
      if (
        state.policy.requireDistinctCaptainBlocks &&
        existing.some((a) => a.captainBlockId === actor.blockId)
      ) {
        throw makeError(
          `Another Captain from Block ${actor.blockId} has already approved release.`,
          409,
          'DUPLICATE_BLOCK_APPROVAL',
        );
      }

      const approval: Approval = {
        id: makeId('app'),
        targetType: 'release_approval',
        targetId: milestone.id,
        captainId: actor.id,
        captainBlockId: actor.blockId!,
        decision: 'approve',
        reason: trimmedReason,
        createdAt: nowIso(),
      };
      state.approvals.push(approval);

      const distinct = distinctCaptainApprovals(state, 'release_approval', milestone.id, 'approve');
      if (distinct.length >= state.policy.requiredCaptainApprovals) {
        milestone.status = 'release_approved';
        project.status = 'release_approved';
        // Append release_approval entry (separate from disbursement!)
        state.ledgerEntries.push({
          id: makeId('led'),
          projectId: project.id,
          entryType: 'release_approval',
          sourceType: 'system',
          amountPkr: milestone.amountPkr,
          actorId: actor.id,
          publicDescription: `Milestone release approved (${distinct.length}/${state.policy.requiredCaptainApprovals} Captains). Disbursement not yet recorded.`,
          isSimulated: true,
          createdAt: nowIso(),
        });
      }
      milestone.updatedAt = nowIso();
      project.updatedAt = nowIso();

      appendAudit(
        state,
        actor,
        'release_approved',
        'milestone',
        milestone.id,
        `Captain (Block ${actor.blockId}) approved release for ${project.reference} (${distinct.length}/${state.policy.requiredCaptainApprovals}).`,
        trimmedReason,
      );
      saveState(state);
      return {
        approval: structuredClone(approval),
        milestone: structuredClone(milestone),
        project: structuredClone(project),
      };
    },

    async recordDisbursement(milestoneId, input) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain') {
        throw makeError('Only authorized Captains can record simulated disbursements.', 403, 'FORBIDDEN');
      }
      const milestone = state.milestones.find((m) => m.id === milestoneId);
      if (!milestone) throw makeError('Milestone not found.', 404, 'NOT_FOUND');
      const project = state.projects.find((p) => p.id === milestone.projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');

      if (project.status === 'disputed' || state.disputes.some((d) => d.projectId === project.id && d.status !== 'resolved')) {
        throw makeError('Open dispute freezes simulated disbursements.', 409, 'DISPUTE_OPEN');
      }
      if (milestone.status === 'settled') {
        throw makeError('This milestone has already been marked as settled.', 409, 'DUPLICATE_DISBURSEMENT');
      }
      if (milestone.status !== 'release_approved') {
        throw makeError(
          'Release approval must be completed before recording a simulated disbursement.',
          409,
          'RELEASE_NOT_APPROVED',
        );
      }

      if (input.idempotencyKey) {
        const dup = state.ledgerEntries.find((e) => e.idempotencyKey === input.idempotencyKey);
        if (dup) {
          return {
            entry: structuredClone(dup),
            milestone: structuredClone(milestone),
            project: structuredClone(project),
          };
        }
      }

      const entries = state.ledgerEntries.filter((e) => e.projectId === project.id);
      const fin = computeProjectFinancials(
        project.fundingGoalPkr,
        project.approvedBudgetPkr,
        entries,
        state.policy,
      );
      if (milestone.amountPkr > fin.availableBalancePkr) {
        throw makeError('Insufficient recorded balance for disbursement.', 409, 'INSUFFICIENT_FUNDS');
      }

      const ref = input.reference.trim();
      if (!ref) throw makeError('Provide a fictional disbursement reference.', 422, 'REF_REQUIRED');

      const approvalEntry = entries.find((e) => e.entryType === 'release_approval');
      const entry: LedgerEntry = {
        id: makeId('led'),
        projectId: project.id,
        entryType: 'simulated_disbursement',
        sourceType: 'system',
        amountPkr: milestone.amountPkr,
        relatedEntryId: approvalEntry?.id ?? null,
        actorId: actor.id,
        privateReceiptRef: ref,
        privateReceiptNote: input.note?.trim() || null,
        publicDescription: 'Simulated disbursement recorded (no real money transferred).',
        isSimulated: true,
        idempotencyKey: input.idempotencyKey || null,
        createdAt: nowIso(),
      };
      state.ledgerEntries.push(entry);
      milestone.status = 'settled';
      milestone.updatedAt = nowIso();
      project.updatedAt = nowIso();

      appendAudit(
        state,
        actor,
        'disbursement_recorded',
        'ledger',
        entry.id,
        `Recorded simulated disbursement of Rs. ${milestone.amountPkr} for ${project.reference}.`,
      );
      saveState(state);
      return {
        entry: structuredClone(entry),
        milestone: structuredClone(milestone),
        project: structuredClone(project),
      };
    },

    async completeProject(projectId) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain') {
        throw makeError('Only Captains can mark a project completed.', 403, 'FORBIDDEN');
      }
      const project = state.projects.find((p) => p.id === projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');
      if (project.status === 'disputed' || state.disputes.some((d) => d.projectId === project.id && d.status !== 'resolved')) {
        throw makeError('Resolve open disputes before completing the project.', 409, 'DISPUTE_OPEN');
      }
      const milestones = state.milestones.filter((m) => m.projectId === project.id);
      if (!milestones.length || milestones.some((m) => m.status !== 'settled')) {
        throw makeError(
          'All planned milestones must be approved and settled before completion.',
          409,
          'MILESTONE_NOT_SETTLED',
        );
      }
      project.status = 'completed';
      project.completedAt = nowIso();
      project.updatedAt = nowIso();
      appendAudit(
        state,
        actor,
        'project_completed',
        'project',
        project.id,
        `Marked ${project.reference} as completed after milestone settlement.`,
      );
      saveState(state);
      return structuredClone(project);
    },
  },

  disputes: {
    async list(projectId) {
      await simulateLatency();
      const all = loadState().disputes;
      return structuredClone(projectId ? all.filter((d) => d.projectId === projectId) : all);
    },

    async submit(input) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'resident' && actor.role !== 'vendor') {
        throw makeError('Only residents or vendors can submit disputes.', 403, 'FORBIDDEN');
      }
      const project = state.projects.find((p) => p.id === input.projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');

      const dispute: Dispute = {
        id: makeId('dsp'),
        reference: `MF-DSP-${301 + state.disputes.length}`,
        projectId: project.id,
        submittedById: actor.id,
        category: input.category,
        reason: input.reason.trim(),
        description: input.description.trim(),
        supportingNote: input.supportingNote?.trim(),
        status: 'open',
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      state.disputes.unshift(dispute);

      // Immediately freeze project releases and preserve previous workflow state
      if (project.status !== 'disputed') {
        project.previousStatusBeforeDispute = project.status;
        project.status = 'disputed';
        project.updatedAt = nowIso();
      }
      appendAudit(
        state,
        actor,
        'dispute_submitted',
        'dispute',
        dispute.id,
        `Submitted dispute ${dispute.reference} on ${project.reference}. Release actions frozen.`,
        dispute.reason,
      );
      saveState(state);
      return structuredClone(dispute);
    },

    async routeByGuardian(disputeId, note) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'guardian') {
        throw makeError('Only Guardians can route disputes.', 403, 'FORBIDDEN');
      }
      const dispute = state.disputes.find((d) => d.id === disputeId);
      if (!dispute) throw makeError('Dispute not found.', 404, 'NOT_FOUND');
      dispute.status = 'under_review';
      dispute.routedByGuardianId = actor.id;
      dispute.routedNote = note.trim() || 'Routed to non-conflicted committee review.';
      dispute.updatedAt = nowIso();
      appendAudit(
        state,
        actor,
        'dispute_routed',
        'dispute',
        dispute.id,
        `Guardian routed dispute ${dispute.reference} to committee review.`,
        dispute.routedNote,
      );
      saveState(state);
      return structuredClone(dispute);
    },

    async resolveByCaptain(disputeId, resolutionNote) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      const dispute = state.disputes.find((d) => d.id === disputeId);
      if (!dispute) throw makeError('Dispute not found.', 404, 'NOT_FOUND');
      const project = state.projects.find((p) => p.id === dispute.projectId);
      if (!project) throw makeError('Linked project not found.', 404, 'NOT_FOUND');
      const eligibility = canCaptainApproveForBlock(actor, project.blockId);
      if (!eligibility.allowed) {
        throw makeError(eligibility.reason || 'Conflict of interest.', 403, 'CONFLICT_OF_INTEREST');
      }
      const trimmed = resolutionNote.trim();
      if (!trimmed) throw makeError('A documented resolution decision is required.', 422, 'REASON_REQUIRED');

      dispute.status = 'resolved';
      dispute.resolvedByCaptainId = actor.id;
      dispute.resolutionNote = trimmed;
      dispute.resolvedAt = nowIso();
      dispute.updatedAt = nowIso();

      const stillOpen = state.disputes.some(
        (d) => d.projectId === project.id && d.status !== 'resolved',
      );
      if (!stillOpen && project.status === 'disputed') {
        project.status = project.previousStatusBeforeDispute || 'in_progress';
        project.previousStatusBeforeDispute = null;
        project.updatedAt = nowIso();
      }
      appendAudit(
        state,
        actor,
        'dispute_resolved',
        'dispute',
        dispute.id,
        `Captain (Block ${actor.blockId}) resolved dispute ${dispute.reference}.`,
        trimmed,
      );
      saveState(state);
      return structuredClone(dispute);
    },
  },

  utilities: {
    async list(projectId) {
      await simulateLatency();
      const all = loadState().utilityChecks;
      return structuredClone(projectId ? all.filter((u) => u.projectId === projectId) : all);
    },

    async update(input) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain') {
        throw makeError('Only Captains can update manual utility coordination records.', 403, 'FORBIDDEN');
      }
      const project = state.projects.find((p) => p.id === input.projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');

      let record = state.utilityChecks.find(
        (u) => u.projectId === input.projectId && u.utility === input.utility,
      );
      if (record) {
        record.status = input.status;
        record.source = input.source.trim();
        record.confirmedDate = input.confirmedDate || null;
        record.notes = input.notes.trim();
        record.recordedBy = actor.id;
        record.updatedAt = nowIso();
      } else {
        record = {
          id: makeId('ut'),
          projectId: input.projectId,
          utility: input.utility,
          status: input.status,
          source: input.source.trim(),
          confirmedDate: input.confirmedDate || null,
          notes: input.notes.trim(),
          recordedBy: actor.id,
          updatedAt: nowIso(),
        };
        state.utilityChecks.push(record);
      }
      appendAudit(
        state,
        actor,
        'utility_check_updated',
        'utility',
        record.id,
        `Updated manual ${record.utility} check for ${project.reference} to ${record.status}.`,
      );
      saveState(state);
      return structuredClone(record);
    },

    async recordProceedReason(projectId, reason) {
      await simulateLatency();
      const state = loadState();
      const actor = getActiveActor(state);
      if (actor.role !== 'captain') {
        throw makeError('Only Captains can record a utility proceed rationale.', 403, 'FORBIDDEN');
      }
      const project = state.projects.find((p) => p.id === projectId);
      if (!project) throw makeError('Project not found.', 404, 'NOT_FOUND');
      const trimmed = reason.trim();
      if (!trimmed) throw makeError('Provide a documented reason for proceeding.', 422, 'REASON_REQUIRED');
      project.utilityOverrideReason = trimmed;
      project.updatedAt = nowIso();
      appendAudit(
        state,
        actor,
        'utility_proceed_reason_recorded',
        'project',
        project.id,
        `Recorded reason to proceed despite Pending/Unknown utility checks on ${project.reference}.`,
        trimmed,
      );
      saveState(state);
      return structuredClone(project);
    },
  },

  public: {
    async getTransparencySnapshot() {
      await simulateLatency();
      const state = loadState();
      return buildPublicTransparencySnapshot({
        issues: state.issues,
        confirmations: state.confirmations,
        decisions: state.decisions,
        projects: state.projects,
        ledgerEntries: state.ledgerEntries,
        bids: state.bids,
        milestones: state.milestones,
        evidence: state.evidence,
        disputes: state.disputes,
        utilityChecks: state.utilityChecks,
      });
    },

    async getPublicProject(projectId) {
      await simulateLatency();
      const state = loadState();
      const project = state.projects.find((p) => p.id === projectId);
      if (!project) return null;
      return toPublicProject({
        project,
        ledgerEntries: state.ledgerEntries,
        bids: state.bids,
        milestones: state.milestones,
        evidence: state.evidence,
        disputes: state.disputes,
        utilityChecks: state.utilityChecks,
      });
    },
  },

  demo: {
    async resetAll() {
      await simulateLatency();
      resetDemoState();
    },
    async loadCompletedWalkthrough() {
      await simulateLatency();
      loadWalkthroughState();
    },
    setFailureSimulation(enabled) {
      setFailureSimulation(enabled);
    },
    getFailureSimulation() {
      return getFailureSimulation();
    },
  },
};
