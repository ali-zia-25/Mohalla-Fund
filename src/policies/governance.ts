import type {
  BlockId,
  GovernancePolicy,
  IssueStatus,
  LedgerEntry,
  ProjectFinancials,
  ProjectStatus,
  Vote,
} from '../types';

/**
 * Proposed engineering baseline defaults for the Model Town pilot demo.
 * These are configurable proposals and NOT finalized production policies.
 */
export const DEFAULT_GOVERNANCE_POLICY: GovernancePolicy = {
  confirmationsRequired: 5,
  archiveAfterDays: 14,
  minResidentVotesForMajority: 2,
  requiredCaptainApprovals: 2,
  biddingThresholdPercent: 70,
  requireAllThreeEvidenceTypes: true,
  requireDistinctCaptainBlocks: true,
};

export const ISSUE_ALLOWED_TRANSITIONS: Record<IssueStatus, IssueStatus[]> = {
  reported: ['confirmed', 'under_review', 'archived', 'rejected'],
  confirmed: ['under_review', 'rejected'],
  under_review: ['under_review', 'approved', 'rejected'],
  rejected: [],
  archived: [],
  approved: [],
};

export const PROJECT_ALLOWED_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  awaiting_funds: ['bidding', 'disputed'],
  bidding: ['vendor_selected', 'disputed'],
  vendor_selected: ['in_progress', 'disputed'],
  in_progress: ['evidence_submitted', 'disputed'],
  evidence_submitted: ['in_progress', 'release_approved', 'disputed'],
  release_approved: ['completed', 'disputed'],
  completed: ['disputed'],
  disputed: [
    'awaiting_funds',
    'bidding',
    'vendor_selected',
    'in_progress',
    'evidence_submitted',
    'release_approved',
    'completed',
  ],
};

export function canTransitionIssue(from: IssueStatus, to: IssueStatus): boolean {
  return ISSUE_ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canTransitionProject(from: ProjectStatus, to: ProjectStatus): boolean {
  return PROJECT_ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isEligibleForArchive(
  issue: { status: IssueStatus; reportedSeverity: string; officialSeverity: string | null; createdAt: string },
  nowIso: string,
  policy: GovernancePolicy = DEFAULT_GOVERNANCE_POLICY,
): boolean {
  if (issue.status !== 'reported') return false;
  if (issue.reportedSeverity === 'Safety-Critical' || issue.officialSeverity === 'Safety-Critical') {
    return false;
  }
  const createdMs = Date.parse(issue.createdAt);
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(createdMs) || !Number.isFinite(nowMs)) return false;
  const ageDays = (nowMs - createdMs) / (1000 * 60 * 60 * 24);
  return ageDays >= policy.archiveAfterDays;
}

export interface VoteTally {
  total: number;
  yes: number;
  no: number;
  meetsMinimum: boolean;
  isTie: boolean;
  passesAdvisoryMajority: boolean;
}

export function tallyAdvisoryVotes(
  votes: Vote[],
  policy: GovernancePolicy = DEFAULT_GOVERNANCE_POLICY,
): VoteTally {
  const yes = votes.filter((v) => v.choice === 'yes').length;
  const no = votes.filter((v) => v.choice === 'no').length;
  const total = yes + no;
  const meetsMinimum = total >= policy.minResidentVotesForMajority;
  const isTie = total > 0 && yes === no;
  const passesAdvisoryMajority = meetsMinimum && yes > no;
  return { total, yes, no, meetsMinimum, isTie, passesAdvisoryMajority };
}

export function hasBlockConflict(actorBlockId: BlockId | null | undefined, targetBlockId: BlockId): boolean {
  if (!actorBlockId) return true;
  return actorBlockId === targetBlockId;
}

/**
 * Computes integer-only PKR financial totals strictly from append-only ledger entries.
 * Never uses floating-point arithmetic. Never double-counts a matched pledge and receipt.
 */
export function computeProjectFinancials(
  fundingGoalPkr: number,
  approvedBudgetPkr: number,
  entries: LedgerEntry[],
  policy: GovernancePolicy = DEFAULT_GOVERNANCE_POLICY,
): ProjectFinancials {
  const goal = Math.max(0, Math.trunc(fundingGoalPkr));
  const budget = Math.max(0, Math.trunc(approvedBudgetPkr));

  let pledgedPkr = 0;
  let receiptConfirmedPkr = 0;
  let releasedApprovedPkr = 0;
  let disbursedPkr = 0;

  const sourceBreakdown = { citizen: 0, csr: 0, government: 0 };
  const matchedPledgeIds = new Set<string>();
  const entryById = new Map<string, LedgerEntry>();

  for (const e of entries) {
    entryById.set(e.id, e);
  }

  // First pass: accumulate corrections by target entry type
  for (const e of entries) {
    const amount = Math.trunc(e.amountPkr);
    switch (e.entryType) {
      case 'pledge':
        pledgedPkr += amount;
        break;
      case 'verified_receipt':
        receiptConfirmedPkr += amount;
        if (e.relatedEntryId) matchedPledgeIds.add(e.relatedEntryId);
        if (e.sourceType === 'citizen') sourceBreakdown.citizen += amount;
        if (e.sourceType === 'csr') sourceBreakdown.csr += amount;
        if (e.sourceType === 'government') sourceBreakdown.government += amount;
        break;
      case 'release_approval':
        releasedApprovedPkr += amount;
        break;
      case 'simulated_disbursement':
        disbursedPkr += amount;
        break;
      case 'correction': {
        const original = e.relatedEntryId ? entryById.get(e.relatedEntryId) : undefined;
        if (original?.entryType === 'pledge') {
          pledgedPkr += amount;
        } else if (original?.entryType === 'verified_receipt') {
          receiptConfirmedPkr += amount;
          if (original.sourceType === 'citizen') sourceBreakdown.citizen += amount;
          if (original.sourceType === 'csr') sourceBreakdown.csr += amount;
          if (original.sourceType === 'government') sourceBreakdown.government += amount;
        } else if (original?.entryType === 'release_approval') {
          releasedApprovedPkr += amount;
        } else if (original?.entryType === 'simulated_disbursement') {
          disbursedPkr += amount;
        }
        break;
      }
    }
  }

  // Compute outstanding pledges (pledges without a matched verified receipt)
  let outstandingPledgePkr = 0;
  for (const e of entries) {
    if (e.entryType === 'pledge' && !matchedPledgeIds.has(e.id)) {
      outstandingPledgePkr += Math.trunc(e.amountPkr);
    }
  }

  const safePledged = Math.max(0, pledgedPkr);
  const safeConfirmed = Math.max(0, receiptConfirmedPkr);
  const safeDisbursed = Math.max(0, disbursedPkr);
  const availableBalancePkr = Math.max(0, safeConfirmed - safeDisbursed);

  // Integer ceiling for exact percentage threshold (e.g. 70% of 50000 = 35000)
  const biddingThresholdPkr = Math.ceil((goal * policy.biddingThresholdPercent) / 100);
  const biddingEligible = goal > 0 && safeConfirmed >= biddingThresholdPkr;
  const percentFunded = goal > 0 ? Math.min(100, Math.floor((safeConfirmed * 100) / goal)) : 0;

  return {
    fundingGoalPkr: goal,
    approvedBudgetPkr: budget,
    pledgedPkr: safePledged,
    outstandingPledgePkr: Math.max(0, outstandingPledgePkr),
    receiptConfirmedPkr: safeConfirmed,
    releasedApprovedPkr: Math.max(0, releasedApprovedPkr),
    disbursedPkr: safeDisbursed,
    availableBalancePkr,
    biddingThresholdPkr,
    biddingEligible,
    percentFunded,
    sourceBreakdown: {
      citizen: Math.max(0, sourceBreakdown.citizen),
      csr: Math.max(0, sourceBreakdown.csr),
      government: Math.max(0, sourceBreakdown.government),
    },
  };
}
