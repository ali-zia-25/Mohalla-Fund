export const BLOCK_IDS = ['A', 'B', 'C', 'D'] as const;
export type BlockId = (typeof BLOCK_IDS)[number];

export type Role = 'resident' | 'captain' | 'vendor' | 'guardian' | 'public';

export type VerificationStatus = 'verified' | 'pending' | 'rejected' | 'suspended';

export const ISSUE_CATEGORIES = [
  'Road',
  'Sewerage',
  'Gas',
  'Water',
  'Streetlight',
  'Other',
] as const;
export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

export const SEVERITY_LEVELS = [
  'Safety-Critical',
  'High',
  'Medium',
  'Low',
] as const;
export type Severity = (typeof SEVERITY_LEVELS)[number];

export const ISSUE_STATUSES = [
  'reported',
  'confirmed',
  'under_review',
  'rejected',
  'archived',
  'approved',
] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export const PROJECT_STATUSES = [
  'awaiting_funds',
  'bidding',
  'vendor_selected',
  'in_progress',
  'evidence_submitted',
  'release_approved',
  'completed',
  'disputed',
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export type FundingSource = 'citizen' | 'csr' | 'government';

export type LedgerEntryType =
  | 'pledge'
  | 'verified_receipt'
  | 'release_approval'
  | 'simulated_disbursement'
  | 'correction';

export type BidStatus = 'submitted' | 'selected' | 'not_selected' | 'withdrawn';

export type EvidenceType = 'before' | 'during' | 'after';

export type DisputeStatus = 'open' | 'under_review' | 'resolved';

export type DisputeCategory =
  | 'suspected_misuse'
  | 'incomplete_work'
  | 'poor_quality'
  | 'conflict_of_interest'
  | 'financial_discrepancy'
  | 'other';

export type UtilityType = 'sewerage' | 'gas' | 'water' | 'electricity';

export type UtilityStatus =
  | 'pending'
  | 'no_known_pending_work'
  | 'unknown'
  | 'not_applicable';

export interface Block {
  id: BlockId;
  name: string;
  description: string;
  centerLat: number;
  centerLng: number;
  /** Simplified polygon bounds for the fictional Model Town demo only. */
  bounds: [number, number][];
}

export interface Household {
  id: string;
  label: string;
  blockId: BlockId;
  verified: boolean;
  verifiedAt: string | null;
  verifiedBy: string | null;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: Exclude<Role, 'public'>;
  blockId: BlockId | null;
  householdId: string | null;
  verificationStatus: VerificationStatus;
  businessName?: string;
  serviceCategory?: string;
  experienceSummary?: string;
  rejectionReason?: string | null;
  isDemoAccount?: boolean;
  createdAt: string;
}

export interface RegistrationRequest {
  id: string;
  type: 'resident' | 'vendor';
  name: string;
  contactPerson?: string;
  email: string;
  phone: string;
  requestedBlockId?: BlockId;
  householdInfo?: string;
  businessName?: string;
  serviceCategory?: string;
  experience?: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string | null;
  createdAt: string;
  decidedAt?: string | null;
  decidedBy?: string | null;
  resultingUserId?: string | null;
}

export interface Confirmation {
  id: string;
  issueId: string;
  householdId: string;
  userId: string;
  createdAt: string;
}

export interface Vote {
  id: string;
  issueId: string;
  userId: string;
  blockId: BlockId;
  choice: 'yes' | 'no';
  createdAt: string;
}

export interface Approval {
  id: string;
  targetType: 'issue_funding' | 'vendor_selection' | 'evidence_review' | 'release_approval';
  targetId: string;
  captainId: string;
  captainBlockId: BlockId;
  decision: 'approve' | 'reject';
  reason: string;
  createdAt: string;
}

export interface Decision {
  id: string;
  issueId: string;
  actorId: string;
  actorRole: Exclude<Role, 'public'>;
  action:
    | 'assign_severity'
    | 'safety_exception'
    | 'emergency_referral'
    | 'move_to_review'
    | 'approve_funding'
    | 'reject'
    | 'defer'
    | 'archive';
  reason: string;
  assignedSeverity?: Severity | null;
  createdAt: string;
}

export interface Issue {
  id: string;
  reference: string;
  title: string;
  description: string;
  category: IssueCategory;
  blockId: BlockId;
  reportedSeverity: Severity;
  officialSeverity: Severity | null;
  status: IssueStatus;
  lat: number;
  lng: number;
  locationNote?: string;
  estimatedBudgetPkr: number | null; // integer PKR
  imageDataUrl?: string | null;
  privacyReviewed?: boolean;
  reporterId: string;
  reporterHouseholdId: string | null;
  safetyExceptionRecorded: boolean;
  emergencyReferralRecorded: boolean;
  emergencyReferralNote?: string | null;
  deferredReason?: string | null;
  rejectedReason?: string | null;
  linkedProjectId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UtilityCheck {
  id: string;
  projectId: string;
  utility: UtilityType;
  status: UtilityStatus;
  source: string;
  confirmedDate: string | null;
  notes: string;
  recordedBy: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  reference: string;
  issueId: string;
  title: string;
  description: string;
  category: IssueCategory;
  blockId: BlockId;
  approvedBudgetPkr: number; // integer PKR (minor units = whole PKR)
  fundingGoalPkr: number; // integer PKR
  status: ProjectStatus;
  previousStatusBeforeDispute?: ProjectStatus | null;
  selectedVendorId?: string | null;
  selectedBidId?: string | null;
  selectionRationale?: string | null;
  utilityOverrideReason?: string | null;
  utilityDeferredReason?: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt?: string | null;
}

export interface LedgerEntry {
  id: string;
  projectId: string;
  entryType: LedgerEntryType;
  sourceType: FundingSource | 'system';
  /** Integer amount in PKR (never floating-point). Signed for corrections. */
  amountPkr: number;
  relatedEntryId?: string | null;
  donorUserId?: string | null;
  donorDisplayName?: string | null;
  anonymousPublic?: boolean;
  actorId: string;
  privateReceiptRef?: string | null;
  privateReceiptNote?: string | null;
  publicDescription: string;
  isSimulated: true;
  idempotencyKey?: string | null;
  createdAt: string;
}

export interface ProjectFinancials {
  fundingGoalPkr: number;
  approvedBudgetPkr: number;
  pledgedPkr: number;
  /** Pledges that do not yet have a matched verified_receipt entry. */
  outstandingPledgePkr: number;
  receiptConfirmedPkr: number;
  releasedApprovedPkr: number;
  disbursedPkr: number;
  /** receiptConfirmedPkr - disbursedPkr (computed ledger balance, never negative). */
  availableBalancePkr: number;
  biddingThresholdPkr: number;
  biddingEligible: boolean;
  percentFunded: number;
  sourceBreakdown: {
    citizen: number;
    csr: number;
    government: number;
  };
}

export interface Bid {
  id: string;
  projectId: string;
  vendorId: string;
  vendorPublicName: string;
  pricePkr: number; // integer PKR
  durationDays: number;
  proposal: string;
  supportingNote?: string;
  status: BidStatus;
  createdAt: string;
}

export interface Evidence {
  id: string;
  milestoneId: string;
  projectId: string;
  vendorId: string;
  type: EvidenceType;
  imageDataUrl: string;
  description: string;
  captureDate: string | null;
  captureLocation: string | null;
  revision: number;
  privacyReviewed: boolean;
  createdAt: string;
}

export interface Milestone {
  id: string;
  projectId: string;
  sequence: number;
  title: string;
  description: string;
  amountPkr: number;
  status:
    | 'pending_evidence'
    | 'evidence_submitted'
    | 'evidence_rejected'
    | 'evidence_approved'
    | 'release_approved'
    | 'settled';
  createdAt: string;
  updatedAt: string;
}

export interface Dispute {
  id: string;
  reference: string;
  projectId: string;
  submittedById: string;
  category: DisputeCategory;
  reason: string;
  description: string;
  supportingNote?: string;
  status: DisputeStatus;
  routedByGuardianId?: string | null;
  routedNote?: string | null;
  resolvedByCaptainId?: string | null;
  resolutionNote?: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
}

export interface AuditEvent {
  id: string;
  actorId: string;
  actorRole: Role;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  reason?: string | null;
  createdAt: string;
}

/* ================= Public allowlist DTOs ================= */

export interface PublicIssue {
  id: string;
  reference: string;
  title: string;
  description: string;
  category: IssueCategory;
  blockId: BlockId;
  reportedSeverity: Severity;
  officialSeverity: Severity | null;
  status: IssueStatus;
  confirmationCount: number;
  confirmationsRequired: number;
  /** Generalized coordinates (rounded to 3 decimal places). */
  lat: number;
  lng: number;
  estimatedBudgetPkr: number | null;
  linkedProjectId: string | null;
  safetyExceptionRecorded: boolean;
  decisionSummaries: Array<{
    action: Decision['action'];
    reason: string;
    createdAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface PublicLedgerEntry {
  id: string;
  projectId: string;
  entryType: LedgerEntryType;
  sourceType: FundingSource | 'system';
  amountPkr: number;
  publicDescription: string;
  isSimulated: true;
  createdAt: string;
}

export interface PublicBid {
  id: string;
  vendorPublicName: string;
  pricePkr: number;
  durationDays: number;
  status: BidStatus;
  createdAt: string;
}

export interface PublicEvidence {
  id: string;
  type: EvidenceType;
  description: string;
  captureDate: string | null;
  hasCaptureLocation: boolean;
  privacyReviewed: boolean;
  imageDataUrl: string | null;
  createdAt: string;
}

export interface PublicDispute {
  id: string;
  reference: string;
  projectId: string;
  category: DisputeCategory;
  status: DisputeStatus;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface PublicProject {
  id: string;
  reference: string;
  issueId: string;
  title: string;
  description: string;
  category: IssueCategory;
  blockId: BlockId;
  status: ProjectStatus;
  financials: ProjectFinancials;
  selectedVendorPublicName: string | null;
  selectionRationale: string | null;
  bids: PublicBid[];
  milestoneStatus: Milestone['status'] | null;
  evidence: PublicEvidence[];
  disputes: PublicDispute[];
  utilitySummary: Array<{
    utility: UtilityType;
    status: UtilityStatus;
    confirmedDate: string | null;
  }>;
  ledger: PublicLedgerEntry[];
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface PublicTransparencySnapshot {
  issues: PublicIssue[];
  projects: PublicProject[];
  totalConfirmedPkr: number;
  totalPledgedPkr: number;
  totalDisbursedPkr: number;
  activeProjectCount: number;
  completedProjectCount: number;
  openDisputeCount: number;
  isSimulated: true;
  generatedAt: string;
}

export interface GovernancePolicy {
  confirmationsRequired: number;
  archiveAfterDays: number;
  minResidentVotesForMajority: number;
  requiredCaptainApprovals: number;
  biddingThresholdPercent: number; // integer 0-100
  requireAllThreeEvidenceTypes: boolean;
  requireDistinctCaptainBlocks: boolean;
}
