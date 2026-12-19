import type { BlockId, Role, UserProfile } from '../types';

export type Permission =
  | 'issue:report'
  | 'issue:confirm'
  | 'issue:review'
  | 'issue:assign_severity'
  | 'issue:vote_funding'
  | 'issue:approve_funding'
  | 'project:pledge'
  | 'ledger:record_receipt'
  | 'ledger:record_correction'
  | 'bid:submit'
  | 'bid:select_vendor'
  | 'evidence:upload'
  | 'evidence:review'
  | 'milestone:approve_release'
  | 'milestone:record_disbursement'
  | 'milestone:complete_project'
  | 'dispute:submit'
  | 'dispute:resolve'
  | 'dispute:route'
  | 'utility:manage'
  | 'guardian:manage_accounts'
  | 'guardian:view_audit'
  | 'transparency:view';

export const ROLE_PERMISSION_MATRIX: Record<Role, Permission[]> = {
  public: ['transparency:view'],
  resident: [
    'issue:report',
    'issue:confirm',
    'issue:vote_funding',
    'project:pledge',
    'dispute:submit',
    'transparency:view',
  ],
  captain: [
    'issue:review',
    'issue:assign_severity',
    'issue:approve_funding',
    'ledger:record_receipt',
    'ledger:record_correction',
    'bid:select_vendor',
    'evidence:review',
    'milestone:approve_release',
    'milestone:record_disbursement',
    'milestone:complete_project',
    'dispute:resolve',
    'utility:manage',
    'transparency:view',
  ],
  vendor: [
    'bid:submit',
    'evidence:upload',
    'dispute:submit',
    'transparency:view',
  ],
  guardian: [
    'guardian:manage_accounts',
    'guardian:view_audit',
    'dispute:route',
    'transparency:view',
  ],
};

export function hasRole(user: UserProfile | null | undefined, roles: Array<Exclude<Role, 'public'>>): boolean {
  if (!user) return false;
  return roles.includes(user.role);
}

export function isVerifiedUser(user: UserProfile | null | undefined): boolean {
  return !!user && user.verificationStatus === 'verified';
}

export function can(user: UserProfile | null | undefined, permission: Permission): boolean {
  if (!user) {
    return ROLE_PERMISSION_MATRIX.public.includes(permission);
  }
  if (permission === 'transparency:view') return true;
  if (!isVerifiedUser(user)) return false;
  return ROLE_PERMISSION_MATRIX[user.role].includes(permission);
}

export function canConfirmIssue(
  user: UserProfile | null | undefined,
  issue: { blockId: BlockId; reporterHouseholdId: string | null },
): { allowed: boolean; reason?: string } {
  if (!user) return { allowed: false, reason: 'Sign in as a verified resident to confirm issues.' };
  if (user.role !== 'resident') {
    return { allowed: false, reason: 'Only verified resident households can confirm neighbourhood issues.' };
  }
  if (!isVerifiedUser(user) || !user.blockId || !user.householdId) {
    return { allowed: false, reason: 'Your household and block assignment must be verified by a Guardian.' };
  }
  if (user.blockId !== issue.blockId) {
    return {
      allowed: false,
      reason: `Only verified households inside Block ${issue.blockId} can confirm this issue.`,
    };
  }
  if (issue.reporterHouseholdId && user.householdId === issue.reporterHouseholdId) {
    return { allowed: false, reason: 'The reporting household cannot confirm its own issue.' };
  }
  return { allowed: true };
}

export function canVoteOnIssueFunding(
  user: UserProfile | null | undefined,
  issue: { blockId: BlockId },
): { allowed: boolean; reason?: string } {
  if (!user) return { allowed: false, reason: 'Sign in as a verified resident from another block to vote.' };
  if (user.role !== 'resident') {
    return { allowed: false, reason: 'Only verified residents cast advisory funding ballots.' };
  }
  if (!isVerifiedUser(user) || !user.blockId) {
    return { allowed: false, reason: 'Your account must be verified with a block assignment to vote.' };
  }
  if (user.blockId === issue.blockId) {
    return {
      allowed: false,
      reason:
        'You can confirm issues in your own block, but you cannot vote on funding decisions that primarily benefit your block.',
    };
  }
  return { allowed: true };
}

export function canCaptainApproveForBlock(
  user: UserProfile | null | undefined,
  targetBlockId: BlockId,
): { allowed: boolean; reason?: string } {
  if (!user) return { allowed: false, reason: 'Sign in as an eligible Captain.' };
  if (user.role !== 'captain') return { allowed: false, reason: 'Captain authorization is required.' };
  if (!isVerifiedUser(user) || !user.blockId) {
    return { allowed: false, reason: 'Captain account must be verified and assigned to a block.' };
  }
  if (user.blockId === targetBlockId) {
    return {
      allowed: false,
      reason: `Conflict of interest: a Captain from Block ${targetBlockId} cannot approve decisions benefiting Block ${targetBlockId}.`,
    };
  }
  return { allowed: true };
}

export const ROLE_LABELS: Record<Role, string> = {
  resident: 'Resident',
  captain: 'Captain',
  vendor: 'Vendor',
  guardian: 'Guardian',
  public: 'Public Visitor',
};

export const ROLE_DESCRIPTIONS: Record<Exclude<Role, 'public'>, string> = {
  resident: 'Report issues, confirm own-block issues, vote on other blocks, and pledge funds.',
  captain: 'Triage severity, approve non-conflicted decisions, verify receipts, and review evidence.',
  vendor: 'Bid on funded projects and submit before/during/after work diary evidence.',
  guardian: 'Verify accounts, manage households/blocks, route disputes, and inspect audit logs.',
};
