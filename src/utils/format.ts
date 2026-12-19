import type {
  DisputeCategory,
  DisputeStatus,
  IssueStatus,
  LedgerEntryType,
  ProjectStatus,
  Severity,
  UtilityStatus,
} from '../types';

export function formatPkr(amountPkr: number): string {
  const safe = Math.trunc(Number.isFinite(amountPkr) ? amountPkr : 0);
  const abs = Math.abs(safe).toLocaleString('en-PK');
  return safe < 0 ? `-Rs. ${abs}` : `Rs. ${abs}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'Not recorded';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Not recorded';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function parsePositiveIntPkr(raw: string | number): number | null {
  const s = String(raw).trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n <= 0) return null;
  return n;
}

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  reported: 'Reported',
  confirmed: 'Confirmed',
  under_review: 'Under Review',
  rejected: 'Rejected',
  archived: 'Archived',
  approved: 'Approved',
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  awaiting_funds: 'Awaiting Funds',
  bidding: 'Bidding Open',
  vendor_selected: 'Vendor Selected',
  in_progress: 'In Progress',
  evidence_submitted: 'Evidence Submitted',
  release_approved: 'Release Approved',
  completed: 'Completed',
  disputed: 'Disputed (Frozen)',
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  'Safety-Critical': 'Safety-Critical',
  High: 'High',
  Medium: 'Medium',
  Low: 'Low',
};

export const LEDGER_TYPE_LABELS: Record<LedgerEntryType, string> = {
  pledge: 'Pledge (Simulated)',
  verified_receipt: 'Simulated Receipt',
  release_approval: 'Release Approval',
  simulated_disbursement: 'Simulated Disbursement',
  correction: 'Correction / Reversal',
};

export const DISPUTE_STATUS_LABELS: Record<DisputeStatus, string> = {
  open: 'Open',
  under_review: 'Under Review',
  resolved: 'Resolved',
};

export const DISPUTE_CATEGORY_LABELS: Record<DisputeCategory, string> = {
  suspected_misuse: 'Suspected Fund Misuse',
  incomplete_work: 'Incomplete Work',
  poor_quality: 'Poor Quality',
  conflict_of_interest: 'Conflict of Interest',
  financial_discrepancy: 'Financial Discrepancy',
  other: 'Other',
};

export const UTILITY_STATUS_LABELS: Record<UtilityStatus, string> = {
  pending: 'Pending',
  no_known_pending_work: 'No known pending work',
  unknown: 'Unknown',
  not_applicable: 'Not applicable',
};

/** PRD marker color mapping for issues and projects. */
export function getIssueMarkerColor(status: IssueStatus): string {
  switch (status) {
    case 'reported':
      return '#B91C1C'; // Red: unconfirmed
    case 'confirmed':
    case 'under_review':
      return '#D97706'; // Orange: confirmed / under review
    case 'approved':
      return '#247A60'; // Green: approved into project
    case 'rejected':
    case 'archived':
      return '#6B7280'; // Neutral gray
  }
}

export function getProjectMarkerColor(status: ProjectStatus): string {
  switch (status) {
    case 'awaiting_funds':
    case 'bidding':
      return '#D97706'; // Orange: funding / bidding
    case 'vendor_selected':
    case 'in_progress':
    case 'evidence_submitted':
    case 'release_approved':
      return '#15803D'; // Green: in progress
    case 'completed':
      return '#2563EB'; // Blue: completed
    case 'disputed':
      return '#B45309'; // Warning amber
  }
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
