import { computeProjectFinancials, DEFAULT_GOVERNANCE_POLICY } from '../policies/governance';
import type {
  Bid,
  Confirmation,
  Decision,
  Dispute,
  Evidence,
  Issue,
  LedgerEntry,
  Milestone,
  Project,
  PublicBid,
  PublicDispute,
  PublicEvidence,
  PublicIssue,
  PublicLedgerEntry,
  PublicProject,
  PublicTransparencySnapshot,
  UtilityCheck,
} from '../types';

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const PHONE_PATTERN = /(?:\+?\d[\d\s().-]{7,}\d)/;
const CNIC_PATTERN = /\b\d{5}-\d{7}-\d\b/;

export function hasPrivateContact(value: string | null | undefined): boolean {
  const s = value || '';
  return EMAIL_PATTERN.test(s) || PHONE_PATTERN.test(s) || CNIC_PATTERN.test(s);
}

export function sanitizePublicText(value: string | null | undefined, fallback: string): string {
  const text = (value || '').trim();
  if (!text) return fallback;
  if (hasPrivateContact(text)) {
    return fallback;
  }
  return text;
}

export function roundPublicCoordinate(coord: number): number {
  return Math.round(Number(coord) * 1000) / 1000;
}

export function toPublicIssue(
  issue: Issue,
  confirmations: Confirmation[],
  decisions: Decision[],
): PublicIssue {
  return {
    id: issue.id,
    reference: issue.reference,
    title: sanitizePublicText(issue.title, 'Community issue reported'),
    description: sanitizePublicText(
      issue.description,
      'Details withheld because this text may contain personal contact information.',
    ),
    category: issue.category,
    blockId: issue.blockId,
    reportedSeverity: issue.reportedSeverity,
    officialSeverity: issue.officialSeverity,
    status: issue.status,
    confirmationCount: confirmations.filter((c) => c.issueId === issue.id).length,
    confirmationsRequired: DEFAULT_GOVERNANCE_POLICY.confirmationsRequired,
    lat: roundPublicCoordinate(issue.lat),
    lng: roundPublicCoordinate(issue.lng),
    estimatedBudgetPkr: issue.estimatedBudgetPkr,
    linkedProjectId: issue.linkedProjectId ?? null,
    safetyExceptionRecorded: issue.safetyExceptionRecorded,
    decisionSummaries: decisions
      .filter((d) => d.issueId === issue.id)
      .map((d) => ({
        action: d.action,
        reason: sanitizePublicText(d.reason, 'Decision reason recorded internally.'),
        createdAt: d.createdAt,
      })),
    createdAt: issue.createdAt,
    updatedAt: issue.updatedAt,
  };
}

export function toPublicLedgerEntry(entry: LedgerEntry): PublicLedgerEntry {
  return {
    id: entry.id,
    projectId: entry.projectId,
    entryType: entry.entryType,
    sourceType: entry.sourceType,
    amountPkr: Math.trunc(entry.amountPkr),
    publicDescription: entry.anonymousPublic
      ? `${sanitizePublicText(entry.publicDescription, 'Community contribution')} (Anonymous)`
      : sanitizePublicText(entry.publicDescription, 'Recorded ledger entry'),
    isSimulated: true,
    createdAt: entry.createdAt,
  };
}

export function toPublicBid(bid: Bid): PublicBid {
  return {
    id: bid.id,
    vendorPublicName: sanitizePublicText(bid.vendorPublicName, 'Registered Contractor'),
    pricePkr: Math.trunc(bid.pricePkr),
    durationDays: bid.durationDays,
    status: bid.status,
    createdAt: bid.createdAt,
  };
}

export function toPublicEvidence(ev: Evidence): PublicEvidence {
  return {
    id: ev.id,
    type: ev.type,
    description: sanitizePublicText(ev.description, 'Work evidence recorded.'),
    captureDate: ev.captureDate,
    hasCaptureLocation: Boolean(ev.captureLocation),
    privacyReviewed: ev.privacyReviewed,
    // Never expose unreviewed evidence images publicly
    imageDataUrl: ev.privacyReviewed ? ev.imageDataUrl : null,
    createdAt: ev.createdAt,
  };
}

export function toPublicDispute(dispute: Dispute): PublicDispute {
  return {
    id: dispute.id,
    reference: dispute.reference,
    projectId: dispute.projectId,
    category: dispute.category,
    status: dispute.status,
    resolutionNote: dispute.resolutionNote
      ? sanitizePublicText(dispute.resolutionNote, 'Resolution recorded by committee.')
      : null,
    createdAt: dispute.createdAt,
    resolvedAt: dispute.resolvedAt ?? null,
  };
}

export function toPublicProject(params: {
  project: Project;
  ledgerEntries: LedgerEntry[];
  bids: Bid[];
  milestones: Milestone[];
  evidence: Evidence[];
  disputes: Dispute[];
  utilityChecks: UtilityCheck[];
}): PublicProject {
  const { project, ledgerEntries, bids, milestones, evidence, disputes, utilityChecks } = params;
  const projectEntries = ledgerEntries.filter((e) => e.projectId === project.id);
  const financials = computeProjectFinancials(
    project.fundingGoalPkr,
    project.approvedBudgetPkr,
    projectEntries,
  );
  const projectBids = bids.filter((b) => b.projectId === project.id);
  const selectedBid = projectBids.find((b) => b.id === project.selectedBidId) ?? null;
  const primaryMilestone = milestones.find((m) => m.projectId === project.id) ?? null;
  const projectEvidence = evidence.filter((e) => e.projectId === project.id);
  const projectDisputes = disputes.filter((d) => d.projectId === project.id);
  const projectUtilities = utilityChecks.filter((u) => u.projectId === project.id);

  return {
    id: project.id,
    reference: project.reference,
    issueId: project.issueId,
    title: sanitizePublicText(project.title, 'Community infrastructure project'),
    description: sanitizePublicText(project.description, 'Approved neighbourhood repair project.'),
    category: project.category,
    blockId: project.blockId,
    status: project.status,
    financials,
    selectedVendorPublicName: selectedBid ? selectedBid.vendorPublicName : null,
    selectionRationale: project.selectionRationale
      ? sanitizePublicText(project.selectionRationale, 'Selection rationale recorded by committee.')
      : null,
    bids: projectBids.map(toPublicBid),
    milestoneStatus: primaryMilestone ? primaryMilestone.status : null,
    evidence: projectEvidence.map(toPublicEvidence),
    disputes: projectDisputes.map(toPublicDispute),
    utilitySummary: projectUtilities.map((u) => ({
      utility: u.utility,
      status: u.status,
      confirmedDate: u.confirmedDate,
    })),
    ledger: projectEntries.map(toPublicLedgerEntry),
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    completedAt: project.completedAt ?? null,
  };
}

export function buildPublicTransparencySnapshot(params: {
  issues: Issue[];
  confirmations: Confirmation[];
  decisions: Decision[];
  projects: Project[];
  ledgerEntries: LedgerEntry[];
  bids: Bid[];
  milestones: Milestone[];
  evidence: Evidence[];
  disputes: Dispute[];
  utilityChecks: UtilityCheck[];
}): PublicTransparencySnapshot {
  const publicIssues = params.issues.map((i) =>
    toPublicIssue(i, params.confirmations, params.decisions),
  );
  const publicProjects = params.projects.map((p) =>
    toPublicProject({
      project: p,
      ledgerEntries: params.ledgerEntries,
      bids: params.bids,
      milestones: params.milestones,
      evidence: params.evidence,
      disputes: params.disputes,
      utilityChecks: params.utilityChecks,
    }),
  );

  return {
    issues: publicIssues,
    projects: publicProjects,
    totalConfirmedPkr: publicProjects.reduce((sum, p) => sum + p.financials.receiptConfirmedPkr, 0),
    totalPledgedPkr: publicProjects.reduce((sum, p) => sum + p.financials.pledgedPkr, 0),
    totalDisbursedPkr: publicProjects.reduce((sum, p) => sum + p.financials.disbursedPkr, 0),
    activeProjectCount: publicProjects.filter((p) => p.status !== 'completed').length,
    completedProjectCount: publicProjects.filter((p) => p.status === 'completed').length,
    openDisputeCount: params.disputes.filter((d) => d.status !== 'resolved').length,
    isSimulated: true,
    generatedAt: new Date().toISOString(),
  };
}
