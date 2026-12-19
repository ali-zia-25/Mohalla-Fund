import type {
  Approval,
  AuditEvent,
  Bid,
  Block,
  BlockId,
  Confirmation,
  Decision,
  Dispute,
  DisputeCategory,
  Evidence,
  EvidenceType,
  GovernancePolicy,
  Household,
  Issue,
  IssueCategory,
  LedgerEntry,
  Milestone,
  Project,
  PublicProject,
  PublicTransparencySnapshot,
  RegistrationRequest,
  Role,
  Severity,
  UserProfile,
  UtilityCheck,
  UtilityStatus,
  UtilityType,
  Vote,
} from '../../types';

export interface RequestOptions {
  signal?: AbortSignal;
  timeout?: number;
  idempotencyKey?: string;
}

export interface CreateIssueInput {
  title: string;
  description: string;
  category: IssueCategory;
  blockId: BlockId;
  reportedSeverity: Severity;
  lat: number;
  lng: number;
  locationNote?: string;
  estimatedBudgetPkr: number | null;
  imageDataUrl?: string | null;
}

export interface RegisterRequestInput {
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
  // Passwords are validated in the form and NEVER persisted in demo mode
}

export interface DecideRegistrationInput {
  status: 'approved' | 'rejected';
  blockId?: BlockId;
  householdLabel?: string;
  reason?: string;
}

export interface AssignUserInput {
  role: Exclude<Role, 'public'>;
  blockId: BlockId | null;
  householdId: string | null;
  verificationStatus?: UserProfile['verificationStatus'];
}

export interface RecordPledgeInput {
  projectId: string;
  amountPkr: number;
  anonymousPublic?: boolean;
}

export interface RecordReceiptInput {
  projectId: string;
  sourceType: 'citizen' | 'csr';
  amountPkr: number;
  relatedPledgeId?: string | null;
  privateReceiptRef: string;
  publicDescription: string;
  privateReceiptNote?: string;
  idempotencyKey?: string;
}

export interface RecordCorrectionInput {
  projectId: string;
  originalEntryId: string;
  amountPkr: number; // signed integer adjustment
  publicDescription: string;
  reason: string;
}

export interface SubmitBidInput {
  projectId: string;
  pricePkr: number;
  durationDays: number;
  proposal: string;
  supportingNote?: string;
}

export interface UploadEvidenceInput {
  milestoneId: string;
  type: EvidenceType;
  imageDataUrl: string;
  description: string;
  captureDate: string | null;
  captureLocation: string | null;
}

export interface SubmitDisputeInput {
  projectId: string;
  category: DisputeCategory;
  reason: string;
  description: string;
  supportingNote?: string;
}

export interface UpdateUtilityCheckInput {
  projectId: string;
  utility: UtilityType;
  status: UtilityStatus;
  source: string;
  confirmedDate: string | null;
  notes: string;
}

export interface AppStateSnapshot {
  blocks: Block[];
  households: Household[];
  users: UserProfile[];
  requests: RegistrationRequest[];
  issues: Issue[];
  confirmations: Confirmation[];
  votes: Vote[];
  approvals: Approval[];
  decisions: Decision[];
  projects: Project[];
  ledgerEntries: LedgerEntry[];
  bids: Bid[];
  milestones: Milestone[];
  evidence: Evidence[];
  disputes: Dispute[];
  utilityChecks: UtilityCheck[];
  auditEvents: AuditEvent[];
  policy: GovernancePolicy;
}

export interface ServiceError extends Error {
  status?: number;
  code?: string;
  fieldErrors?: Record<string, string>;
}

export interface MohallaService {
  readonly mode: 'mock' | 'rest';

  auth: {
    getCurrentUser(options?: RequestOptions): Promise<UserProfile | null>;
    loginDemo(userId: string, options?: RequestOptions): Promise<UserProfile>;
    loginWithCredentials(
      credentials: { email: string; password: string },
      options?: RequestOptions,
    ): Promise<UserProfile>;
    logout(options?: RequestOptions): Promise<void>;
    listDemoAccounts(options?: RequestOptions): Promise<UserProfile[]>;
  };

  registrations: {
    list(options?: RequestOptions): Promise<RegistrationRequest[]>;
    submit(input: RegisterRequestInput, options?: RequestOptions): Promise<RegistrationRequest>;
    decide(
      requestId: string,
      input: DecideRegistrationInput,
      options?: RequestOptions,
    ): Promise<{ request: RegistrationRequest; user: UserProfile | null }>;
  };

  guardian: {
    listUsers(options?: RequestOptions): Promise<UserProfile[]>;
    assignUser(userId: string, input: AssignUserInput, options?: RequestOptions): Promise<UserProfile>;
    listBlocks(options?: RequestOptions): Promise<Block[]>;
    listHouseholds(options?: RequestOptions): Promise<Household[]>;
    createHousehold(
      input: { label: string; blockId: BlockId; verified: boolean },
      options?: RequestOptions,
    ): Promise<Household>;
    verifyHousehold(
      householdId: string,
      verified: boolean,
      options?: RequestOptions,
    ): Promise<Household>;
    listAuditEvents(options?: RequestOptions): Promise<AuditEvent[]>;
    getPolicy(options?: RequestOptions): Promise<GovernancePolicy>;
    updatePolicy(
      patch: Partial<GovernancePolicy>,
      options?: RequestOptions,
    ): Promise<GovernancePolicy>;
  };

  issues: {
    list(options?: RequestOptions): Promise<Issue[]>;
    get(issueId: string, options?: RequestOptions): Promise<Issue | null>;
    create(input: CreateIssueInput, options?: RequestOptions): Promise<Issue>;
    confirm(issueId: string, options?: RequestOptions): Promise<Confirmation>;
    listConfirmations(issueId?: string, options?: RequestOptions): Promise<Confirmation[]>;
    assignSeverity(
      issueId: string,
      severity: Severity,
      reason: string,
      options?: RequestOptions,
    ): Promise<Issue>;
    recordSafetyException(
      issueId: string,
      reason: string,
      options?: RequestOptions,
    ): Promise<Issue>;
    recordEmergencyReferral(
      issueId: string,
      note: string,
      options?: RequestOptions,
    ): Promise<Issue>;
    moveToReview(issueId: string, reason: string, options?: RequestOptions): Promise<Issue>;
    defer(issueId: string, reason: string, options?: RequestOptions): Promise<Issue>;
    reject(issueId: string, reason: string, options?: RequestOptions): Promise<Issue>;
    archiveStale(issueId: string, options?: RequestOptions): Promise<Issue>;
    castVote(
      issueId: string,
      choice: 'yes' | 'no',
      options?: RequestOptions,
    ): Promise<Vote>;
    listVotes(issueId?: string, options?: RequestOptions): Promise<Vote[]>;
    approveFunding(
      issueId: string,
      reason: string,
      options?: RequestOptions,
    ): Promise<{ approval: Approval; issue: Issue; project: Project | null }>;
    listDecisions(issueId?: string, options?: RequestOptions): Promise<Decision[]>;
    listApprovals(
      targetType?: Approval['targetType'],
      targetId?: string,
      options?: RequestOptions,
    ): Promise<Approval[]>;
  };

  projects: {
    list(options?: RequestOptions): Promise<Project[]>;
    get(projectId: string, options?: RequestOptions): Promise<Project | null>;
    listLedger(projectId?: string, options?: RequestOptions): Promise<LedgerEntry[]>;
    recordPledge(input: RecordPledgeInput, options?: RequestOptions): Promise<LedgerEntry>;
    recordReceipt(input: RecordReceiptInput, options?: RequestOptions): Promise<LedgerEntry>;
    recordCorrection(input: RecordCorrectionInput, options?: RequestOptions): Promise<LedgerEntry>;
    listBids(projectId?: string, options?: RequestOptions): Promise<Bid[]>;
    submitBid(input: SubmitBidInput, options?: RequestOptions): Promise<Bid>;
    approveVendorSelection(
      projectId: string,
      bidId: string,
      rationale: string,
      options?: RequestOptions,
    ): Promise<{ approval: Approval; project: Project }>;
    startWork(projectId: string, options?: RequestOptions): Promise<Project>;
  };

  milestones: {
    list(projectId?: string, options?: RequestOptions): Promise<Milestone[]>;
    listEvidence(milestoneId?: string, options?: RequestOptions): Promise<Evidence[]>;
    uploadEvidence(input: UploadEvidenceInput, options?: RequestOptions): Promise<Evidence>;
    markEvidencePrivacyReviewed(
      evidenceId: string,
      reviewed: boolean,
      options?: RequestOptions,
    ): Promise<Evidence>;
    reviewEvidence(
      milestoneId: string,
      decision: 'approve' | 'reject',
      reason: string,
      options?: RequestOptions,
    ): Promise<{ approval: Approval; milestone: Milestone; project: Project }>;
    approveRelease(
      milestoneId: string,
      reason: string,
      options?: RequestOptions,
    ): Promise<{ approval: Approval; milestone: Milestone; project: Project }>;
    recordDisbursement(
      milestoneId: string,
      input: { reference: string; note?: string; idempotencyKey?: string },
      options?: RequestOptions,
    ): Promise<{ entry: LedgerEntry; milestone: Milestone; project: Project }>;
    completeProject(projectId: string, options?: RequestOptions): Promise<Project>;
  };

  disputes: {
    list(projectId?: string, options?: RequestOptions): Promise<Dispute[]>;
    submit(input: SubmitDisputeInput, options?: RequestOptions): Promise<Dispute>;
    routeByGuardian(
      disputeId: string,
      note: string,
      options?: RequestOptions,
    ): Promise<Dispute>;
    resolveByCaptain(
      disputeId: string,
      resolutionNote: string,
      options?: RequestOptions,
    ): Promise<Dispute>;
  };

  utilities: {
    list(projectId?: string, options?: RequestOptions): Promise<UtilityCheck[]>;
    update(input: UpdateUtilityCheckInput, options?: RequestOptions): Promise<UtilityCheck>;
    recordProceedReason(
      projectId: string,
      reason: string,
      options?: RequestOptions,
    ): Promise<Project>;
  };

  public: {
    getTransparencySnapshot(options?: RequestOptions): Promise<PublicTransparencySnapshot>;
    getPublicProject(projectId: string, options?: RequestOptions): Promise<PublicProject | null>;
  };

  demo: {
    resetAll(): Promise<void>;
    loadCompletedWalkthrough(): Promise<void>;
    setFailureSimulation(enabled: boolean): void;
    getFailureSimulation(): boolean;
  };
}
