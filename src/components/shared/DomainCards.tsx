import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {
  Bid,
  Evidence,
  Issue,
  LedgerEntry,
  Project,
  ProjectFinancials,
  PublicBid,
  PublicEvidence,
  PublicIssue,
  PublicLedgerEntry,
  PublicProject,
  UtilityCheck,
} from '../../types';
import {
  cn,
  formatDate,
  formatDateTime,
  formatPkr,
  LEDGER_TYPE_LABELS,
} from '../../utils/format';
import {
  Card,
  FundingProgress,
  SeverityBadge,
  StatusBadge,
} from '../ui';

/* ================= IssueCard ================= */

export function IssueCard({
  issue,
  confirmationCount,
  confirmationsRequired = 5,
  linkTo,
}: {
  issue: Issue | PublicIssue;
  confirmationCount?: number;
  confirmationsRequired?: number;
  linkTo?: string;
}) {
  const count =
    confirmationCount ?? ('confirmationCount' in issue ? issue.confirmationCount : 0);
  const official = issue.officialSeverity;
  const href = linkTo || `/issues/${issue.id}`;

  return (
    <Card className="p-4 sm:p-5 flex flex-col justify-between gap-3 hover:border-civic-emerald/50 transition-colors">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-civic-emerald">
            <span className="font-mono text-[11px] bg-civic-soft px-2 py-0.5 rounded">
              {issue.reference}
            </span>
            <span>{issue.category}</span>
          </div>
          <StatusBadge status={issue.status} />
        </div>

        <Link
          to={href}
          className="block font-heading font-semibold text-base text-civic-text hover:text-civic-emerald transition-colors leading-snug"
        >
          {issue.title}
        </Link>

        <p className="text-xs text-civic-muted line-clamp-2 leading-relaxed">
          {issue.description}
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          <SeverityBadge severity={official ?? issue.reportedSeverity} labelPrefix={official ? 'Official' : 'Reported'} />
        </div>
      </div>

      <div className="pt-3 border-t border-civic-border space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-civic-muted">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
            Block {issue.blockId}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            {count}/{confirmationsRequired} confirmed
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            {formatDate(issue.createdAt)}
          </span>
        </div>

        <Link
          to={href}
          className="inline-flex items-center gap-1 text-xs font-semibold text-civic-emerald hover:text-civic-forest transition-colors"
        >
          View details <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </Card>
  );
}

/* ================= ProjectCard ================= */

export function ProjectCard({
  project,
  financials,
  linkTo,
}: {
  project: Project | PublicProject;
  financials: ProjectFinancials;
  linkTo?: string;
}) {
  const href = linkTo || `/projects/${project.id}`;
  return (
    <Card className="p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-civic-emerald/50 transition-colors">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-civic-emerald">
            <span className="font-mono text-[11px] bg-civic-soft px-2 py-0.5 rounded">
              {project.reference}
            </span>
            <span>{project.category}</span>
          </div>
          <StatusBadge status={project.status} />
        </div>

        <Link
          to={href}
          className="block font-heading font-semibold text-base text-civic-text hover:text-civic-emerald transition-colors leading-snug"
        >
          {project.title}
        </Link>
        <p className="text-xs text-civic-muted line-clamp-2">{project.description}</p>
      </div>

      <div className="space-y-3 pt-3 border-t border-civic-border">
        <FundingProgress
          goalPkr={financials.fundingGoalPkr}
          confirmedPkr={financials.receiptConfirmedPkr}
          pledgedPkr={financials.pledgedPkr}
          compact
        />
        <div className="flex items-center justify-between text-xs">
          <span className="text-civic-muted">
            Block {project.blockId} · Available{' '}
            <strong className="text-civic-text tabular-nums">
              {formatPkr(financials.availableBalancePkr)}
            </strong>
          </span>
          <Link
            to={href}
            className="inline-flex items-center gap-1 font-semibold text-civic-emerald hover:text-civic-forest"
          >
            Open <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </Card>
  );
}

/* ================= LedgerTable ================= */

export function LedgerTable({
  entries,
  showPrivateRefs = false,
}: {
  entries: Array<LedgerEntry | PublicLedgerEntry>;
  showPrivateRefs?: boolean;
}) {
  if (!entries.length) {
    return (
      <p className="text-sm text-civic-muted py-4">
        No ledger entries recorded yet for this project.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto -mx-1 px-1">
      <table className="w-full text-left text-xs border-collapse min-w-[640px]">
        <thead>
          <tr className="border-b border-civic-border text-civic-muted">
            <th className="py-2.5 px-3 font-semibold">Date</th>
            <th className="py-2.5 px-3 font-semibold">Type</th>
            <th className="py-2.5 px-3 font-semibold">Source</th>
            <th className="py-2.5 px-3 font-semibold">Description</th>
            {showPrivateRefs && <th className="py-2.5 px-3 font-semibold">Private Ref</th>}
            <th className="py-2.5 px-3 font-semibold text-right">Amount (PKR)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-civic-border/70">
          {entries.map((entry) => {
            const isOutflow = entry.entryType === 'simulated_disbursement';
            const isNegativeCorrection = entry.entryType === 'correction' && entry.amountPkr < 0;
            const privateRef = 'privateReceiptRef' in entry ? entry.privateReceiptRef : null;
            return (
              <tr key={entry.id} className="hover:bg-civic-bg/60">
                <td className="py-2.5 px-3 whitespace-nowrap text-civic-muted">
                  {formatDateTime(entry.createdAt)}
                </td>
                <td className="py-2.5 px-3 whitespace-nowrap">
                  <span className="font-medium text-civic-text">
                    {LEDGER_TYPE_LABELS[entry.entryType]}
                  </span>
                </td>
                <td className="py-2.5 px-3 capitalize text-civic-muted">{entry.sourceType}</td>
                <td className="py-2.5 px-3 text-civic-text max-w-xs">
                  {entry.publicDescription}
                  {'relatedEntryId' in entry && entry.relatedEntryId && (
                    <span className="block text-[10px] font-mono text-civic-muted mt-0.5">
                      Linked: {entry.relatedEntryId}
                    </span>
                  )}
                </td>
                {showPrivateRefs && (
                  <td className="py-2.5 px-3 font-mono text-[11px] text-civic-muted whitespace-nowrap">
                    {privateRef || '—'}
                  </td>
                )}
                <td
                  className={cn(
                    'py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap',
                    entry.entryType === 'pledge' && 'text-amber-700',
                    entry.entryType === 'verified_receipt' && 'text-civic-success',
                    (isOutflow || isNegativeCorrection) && 'text-civic-error',
                    entry.entryType === 'release_approval' && 'text-civic-info',
                  )}
                >
                  {isOutflow ? '-' : entry.amountPkr > 0 && entry.entryType === 'verified_receipt' ? '+' : ''}
                  {formatPkr(entry.amountPkr)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-[11px] text-civic-muted mt-2">
        Append-only simulated ledger. Entries cannot be edited or deleted; corrections reference the original entry ID.
        Recorded balance is not a bank balance.
      </p>
    </div>
  );
}

/* ================= BidComparison ================= */

export function BidComparison({
  bids,
  availableBalancePkr,
  renderActions,
}: {
  bids: Array<Bid | PublicBid>;
  availableBalancePkr?: number;
  renderActions?: (bid: Bid) => React.ReactNode;
}) {
  if (!bids.length) {
    return (
      <p className="text-sm text-civic-muted py-4">
        No vendor bids have been submitted yet.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse min-w-[600px]">
        <thead>
          <tr className="border-b border-civic-border text-civic-muted">
            <th className="py-2.5 px-3 font-semibold">Vendor</th>
            <th className="py-2.5 px-3 font-semibold text-right">Bid Price</th>
            <th className="py-2.5 px-3 font-semibold">Est. Duration</th>
            <th className="py-2.5 px-3 font-semibold">Status</th>
            {renderActions && <th className="py-2.5 px-3 font-semibold text-right">Action</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-civic-border/70">
          {bids.map((b) => {
            const unaffordable =
              typeof availableBalancePkr === 'number' && b.pricePkr > availableBalancePkr;
            return (
              <tr key={b.id} className="hover:bg-civic-bg/60 align-top">
                <td className="py-3 px-3">
                  <div className="font-semibold text-civic-text">{b.vendorPublicName}</div>
                  {'proposal' in b && b.proposal && (
                    <p className="text-[11px] text-civic-muted mt-1 max-w-md">{b.proposal}</p>
                  )}
                  <span className="text-[10px] text-civic-muted block mt-1">
                    Submitted {formatDate(b.createdAt)}
                  </span>
                </td>
                <td className="py-3 px-3 text-right whitespace-nowrap">
                  <span className="font-semibold tabular-nums text-civic-text">
                    {formatPkr(b.pricePkr)}
                  </span>
                  {unaffordable && (
                    <span className="block text-[10px] font-medium text-civic-error mt-0.5">
                      Exceeds confirmed balance
                    </span>
                  )}
                </td>
                <td className="py-3 px-3 whitespace-nowrap text-civic-text tabular-nums">
                  {b.durationDays} {b.durationDays === 1 ? 'day' : 'days'}
                </td>
                <td className="py-3 px-3 whitespace-nowrap">
                  <StatusBadge status={b.status} />
                </td>
                {renderActions && (
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    {renderActions(b as Bid)}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-[11px] text-civic-muted mt-2">
        No automatic cheapest-bid selection or reputation scoring is used. Captains compare bids and record written rationale.
      </p>
    </div>
  );
}

/* ================= EvidenceGallery ================= */

export function EvidenceGallery({
  evidence,
  onTogglePrivacy,
}: {
  evidence: Array<Evidence | PublicEvidence>;
  onTogglePrivacy?: (evidenceId: string, next: boolean) => void;
}) {
  const categories: Array<'before' | 'during' | 'after'> = ['before', 'during', 'after'];
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {categories.map((type) => {
        const items = evidence.filter((e) => e.type === type);
        const latest = items[items.length - 1];
        return (
          <Card key={type} className="p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-civic-forest">
                {type} work
              </h4>
              {latest ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-civic-success">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {items.length} file(s)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-civic-warning">
                  <AlertTriangle className="w-3.5 h-3.5" /> Missing
                </span>
              )}
            </div>
            {latest ? (
              <>
                {latest.imageDataUrl ? (
                  <img
                    src={latest.imageDataUrl}
                    alt={`${type} work evidence`}
                    className="w-full h-40 object-cover rounded-lg border border-civic-border bg-civic-bg"
                  />
                ) : (
                  <div className="w-full h-40 rounded-lg border border-dashed border-civic-border bg-civic-bg flex flex-col items-center justify-center p-3 text-center text-xs text-civic-muted">
                    <ShieldCheck className="w-5 h-5 text-civic-emerald mb-1" />
                    Image withheld pending privacy review
                  </div>
                )}
                <p className="text-xs text-civic-text">{latest.description}</p>
                <div className="text-[11px] text-civic-muted space-y-0.5">
                  <div>
                    Capture date: {latest.captureDate || 'Not provided (missing metadata)'}
                  </div>
                  <div>
                    Capture location:{' '}
                    {'captureLocation' in latest
                      ? latest.captureLocation || 'Not provided (missing metadata)'
                      : latest.hasCaptureLocation
                        ? 'Recorded internally'
                        : 'Not provided'}
                  </div>
                  <div>Uploaded: {formatDateTime(latest.createdAt)}</div>
                </div>
                {onTogglePrivacy && (
                  <label className="flex items-center gap-2 text-xs text-civic-text pt-2 border-t border-civic-border cursor-pointer">
                    <input
                      type="checkbox"
                      checked={latest.privacyReviewed}
                      onChange={(e) => onTogglePrivacy(latest.id, e.target.checked)}
                      className="rounded border-civic-border text-civic-emerald"
                    />
                    Privacy reviewed (safe for public view)
                  </label>
                )}
              </>
            ) : (
              <div className="h-40 rounded-lg border border-dashed border-civic-border bg-civic-bg flex items-center justify-center text-xs text-civic-muted px-4 text-center">
                No {type}-work evidence uploaded yet.
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

/* ================= UtilityChecklist ================= */

export function UtilityChecklist({ checks }: { checks: UtilityCheck[] }) {
  const hasWarning = checks.some((c) => c.status === 'pending' || c.status === 'unknown');
  return (
    <div className="space-y-3">
      {hasWarning && (
        <div
          className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2"
          role="alert"
        >
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <strong>Dig-Once Warning (Demo Preview P1):</strong> One or more utilities are marked{' '}
            <em>Pending</em> or <em>Unknown</em>. Never treat Unknown as cleared. Record a deferral
            or a documented reason before proceeding.
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {checks.map((c) => (
          <Card key={c.id} className="p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold capitalize text-civic-text">{c.utility}</span>
              <StatusBadge status={c.status} />
            </div>
            <p className="text-xs text-civic-muted">Source: {c.source || 'Not recorded'}</p>
            <p className="text-xs text-civic-muted">
              Confirmed date: {c.confirmedDate ? formatDate(c.confirmedDate) : 'Not recorded'}
            </p>
            {c.notes && <p className="text-xs text-civic-text pt-1">{c.notes}</p>}
          </Card>
        ))}
      </div>
    </div>
  );
}
