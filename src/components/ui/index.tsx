import React, { useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { env } from '../../config/env';
import { can, type Permission } from '../../policies/permissions';
import type {
  DisputeStatus,
  IssueStatus,
  ProjectStatus,
  Severity,
  UserProfile,
  UtilityStatus,
} from '../../types';
import {
  cn,
  DISPUTE_STATUS_LABELS,
  formatDateTime,
  formatPkr,
  ISSUE_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
  SEVERITY_LABELS,
  UTILITY_STATUS_LABELS,
} from '../../utils/format';

/* ================= Button ================= */

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'gold';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-civic-emerald text-white hover:bg-civic-emerald-hover shadow-sm disabled:opacity-55',
    secondary: 'bg-civic-forest text-white hover:bg-civic-forest-light shadow-sm disabled:opacity-55',
    outline:
      'bg-white text-civic-text border border-civic-border hover:bg-civic-soft hover:border-civic-emerald/40 disabled:opacity-55',
    ghost: 'bg-transparent text-civic-text hover:bg-civic-soft disabled:opacity-50',
    danger: 'bg-red-700 text-white hover:bg-red-800 shadow-sm disabled:opacity-55',
    gold: 'bg-civic-gold text-civic-forest font-semibold hover:bg-[#c9a55b] shadow-sm disabled:opacity-55',
  };
  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'h-9 px-3 text-xs rounded-lg gap-1.5',
    md: 'min-h-[42px] px-4 py-2 text-sm rounded-control gap-2',
    lg: 'min-h-[46px] px-5 py-2.5 text-sm rounded-control gap-2',
  };

  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-emerald focus-visible:ring-offset-1 cursor-pointer disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}

/* ================= Card ================= */

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'bg-civic-card border border-civic-border rounded-card shadow-card',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/* ================= Form Controls ================= */

export function FieldLabel({
  htmlFor,
  required,
  children,
  hint,
}: {
  htmlFor?: string;
  required?: boolean;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="mb-1.5">
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium text-civic-text"
      >
        {children}
        {required && <span className="text-civic-error ml-0.5">*</span>}
      </label>
      {hint && <p className="text-xs text-civic-muted mt-0.5">{hint}</p>}
    </div>
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-civic-border rounded-control text-civic-text placeholder:text-civic-muted/70 focus:outline-none focus:border-civic-emerald focus:ring-2 focus:ring-civic-emerald/20 disabled:bg-civic-bg disabled:cursor-not-allowed',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full px-3 py-2 text-sm bg-white border border-civic-border rounded-control text-civic-text placeholder:text-civic-muted/70 focus:outline-none focus:border-civic-emerald focus:ring-2 focus:ring-civic-emerald/20 disabled:bg-civic-bg disabled:cursor-not-allowed',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-civic-border rounded-control text-civic-text focus:outline-none focus:border-civic-emerald focus:ring-2 focus:ring-civic-emerald/20 disabled:bg-civic-bg disabled:cursor-not-allowed',
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';

/* ================= Badges ================= */

export function StatusBadge({
  status,
  className,
}: {
  status: IssueStatus | ProjectStatus | DisputeStatus | UtilityStatus | string;
  className?: string;
}) {
  const styles: Record<string, string> = {
    // Issue statuses
    reported: 'bg-red-50 text-red-800 border-red-200',
    confirmed: 'bg-amber-50 text-amber-800 border-amber-200',
    under_review: 'bg-orange-50 text-orange-800 border-orange-200',
    approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    rejected: 'bg-slate-100 text-slate-700 border-slate-200',
    archived: 'bg-slate-100 text-slate-600 border-slate-200',
    // Project statuses
    awaiting_funds: 'bg-amber-50 text-amber-800 border-amber-200',
    bidding: 'bg-blue-50 text-blue-800 border-blue-200',
    vendor_selected: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    in_progress: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    evidence_submitted: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    release_approved: 'bg-teal-50 text-teal-800 border-teal-200',
    completed: 'bg-blue-50 text-blue-800 border-blue-200',
    disputed: 'bg-red-50 text-red-800 border-red-200',
    // Dispute statuses
    open: 'bg-red-50 text-red-800 border-red-200',
    resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    // Utility statuses
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    no_known_pending_work: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    unknown: 'bg-orange-50 text-orange-800 border-orange-200',
    not_applicable: 'bg-slate-100 text-slate-600 border-slate-200',
    // Generic
    verified: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    submitted: 'bg-blue-50 text-blue-800 border-blue-200',
    selected: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    not_selected: 'bg-slate-100 text-slate-600 border-slate-200',
    settled: 'bg-blue-50 text-blue-800 border-blue-200',
    evidence_approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    evidence_rejected: 'bg-red-50 text-red-800 border-red-200',
    pending_evidence: 'bg-amber-50 text-amber-800 border-amber-200',
  };

  const label =
    (ISSUE_STATUS_LABELS as Record<string, string>)[status] ||
    (PROJECT_STATUS_LABELS as Record<string, string>)[status] ||
    (DISPUTE_STATUS_LABELS as Record<string, string>)[status] ||
    (UTILITY_STATUS_LABELS as Record<string, string>)[status] ||
    status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap',
        styles[status] || 'bg-slate-100 text-slate-700 border-slate-200',
        className,
      )}
    >
      {label}
    </span>
  );
}

export function SeverityBadge({
  severity,
  labelPrefix,
}: {
  severity: Severity | null | undefined;
  labelPrefix?: string;
}) {
  if (!severity) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
        {labelPrefix ? `${labelPrefix}: ` : ''}Unassigned
      </span>
    );
  }
  const map: Record<Severity, string> = {
    'Safety-Critical': 'bg-red-100 text-red-900 border-red-300',
    High: 'bg-orange-50 text-orange-800 border-orange-200',
    Medium: 'bg-amber-50 text-amber-800 border-amber-200',
    Low: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold border whitespace-nowrap',
        map[severity],
      )}
    >
      {severity === 'Safety-Critical' && <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />}
      {labelPrefix ? `${labelPrefix}: ` : ''}
      {SEVERITY_LABELS[severity]}
    </span>
  );
}

/* ================= Layout Helpers ================= */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-civic-emerald mb-1">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl sm:text-[26px] font-bold text-civic-text leading-tight">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-civic-muted mt-1 max-w-2xl">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  subtitle,
  icon,
  tone = 'emerald',
  tabular = false,
}: {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  tone?: 'emerald' | 'forest' | 'gold' | 'warning' | 'info' | 'danger';
  tabular?: boolean;
}) {
  const tones: Record<string, string> = {
    emerald: 'bg-civic-soft text-civic-emerald',
    forest: 'bg-emerald-950/10 text-civic-forest',
    gold: 'bg-civic-gold-soft text-amber-800',
    warning: 'bg-amber-50 text-amber-700',
    info: 'bg-blue-50 text-blue-700',
    danger: 'bg-red-50 text-red-700',
  };
  return (
    <Card className="p-4 sm:p-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-civic-muted truncate">{label}</p>
        <p
          className={cn(
            'text-2xl font-bold text-civic-text mt-1.5 leading-none',
            tabular && 'tabular-nums',
          )}
        >
          {value}
        </p>
        {subtitle && <p className="text-xs text-civic-muted mt-2">{subtitle}</p>}
      </div>
      <div
        className={cn(
          'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
          tones[tone],
        )}
        aria-hidden="true"
      >
        {icon}
      </div>
    </Card>
  );
}

/* ================= Progress Indicators ================= */

export function FundingProgress({
  goalPkr,
  confirmedPkr,
  pledgedPkr,
  thresholdPercent = 70,
  compact = false,
}: {
  goalPkr: number;
  confirmedPkr: number;
  pledgedPkr: number;
  thresholdPercent?: number;
  compact?: boolean;
}) {
  const confirmedPct = goalPkr > 0 ? Math.min(100, Math.round((confirmedPkr * 100) / goalPkr)) : 0;
  const pledgedPct = goalPkr > 0 ? Math.min(100, Math.round((pledgedPkr * 100) / goalPkr)) : 0;
  const thresholdPkr = Math.ceil((goalPkr * thresholdPercent) / 100);
  const unlocked = confirmedPkr >= thresholdPkr;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs gap-2">
        <span className="font-semibold text-civic-text tabular-nums">
          {formatPkr(confirmedPkr)}{' '}
          <span className="font-normal text-civic-muted">confirmed of {formatPkr(goalPkr)}</span>
        </span>
        <span className="font-semibold text-civic-emerald tabular-nums">{confirmedPct}%</span>
      </div>
      <div className="relative h-2.5 bg-civic-bg rounded-full overflow-hidden border border-civic-border">
        <div
          className="absolute inset-y-0 left-0 bg-civic-gold/45 transition-all duration-300"
          style={{ width: `${Math.max(confirmedPct, pledgedPct)}%` }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-y-0 left-0 bg-civic-emerald transition-all duration-300"
          style={{ width: `${confirmedPct}%` }}
          role="progressbar"
          aria-valuenow={confirmedPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Receipt-confirmed funding progress"
        />
        <div
          className="absolute inset-y-0 w-0.5 bg-civic-forest"
          style={{ left: `${thresholdPercent}%` }}
          title={`${thresholdPercent}% bidding unlock threshold (${formatPkr(thresholdPkr)})`}
          aria-hidden="true"
        />
      </div>
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-civic-muted">
          <span className="tabular-nums">
            Pledged (unconfirmed included): {formatPkr(pledgedPkr)}
          </span>
          <span className={unlocked ? 'text-civic-success font-medium' : 'text-civic-warning font-medium'}>
            {unlocked
              ? `Bidding threshold met (≥${thresholdPercent}%)`
              : `Needs ${formatPkr(Math.max(0, thresholdPkr - confirmedPkr))} more confirmed to unlock bidding`}
          </span>
        </div>
      )}
    </div>
  );
}

export function ApprovalProgress({
  current,
  required = 2,
  label = 'Independent Captain Approvals',
}: {
  current: number;
  required?: number;
  label?: string;
}) {
  const met = current >= required;
  return (
    <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-civic-bg border border-civic-border">
      <div className="flex items-center gap-2 text-xs font-medium text-civic-text">
        {met ? (
          <CheckCircle2 className="w-4 h-4 text-civic-success shrink-0" aria-hidden="true" />
        ) : (
          <Info className="w-4 h-4 text-civic-warning shrink-0" aria-hidden="true" />
        )}
        <span>{label}</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex gap-1" aria-hidden="true">
          {Array.from({ length: required }).map((_, idx) => (
            <span
              key={idx}
              className={cn(
                'w-5 h-1.5 rounded-full',
                idx < current ? 'bg-civic-emerald' : 'bg-civic-border',
              )}
            />
          ))}
        </div>
        <span className="text-xs font-semibold tabular-nums text-civic-text">
          {current}/{required}
        </span>
      </div>
    </div>
  );
}

/* ================= Empty / Error / Loading ================= */

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="p-8 sm:p-10 text-center flex flex-col items-center">
      <div className="w-12 h-12 rounded-2xl bg-civic-soft text-civic-emerald flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-civic-text">{title}</h3>
      <p className="text-sm text-civic-muted mt-1 max-w-md">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

export function ErrorState({
  title = 'Could not load data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Card className="p-6 border-red-200 bg-red-50/40" role="alert">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-civic-error shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-red-900">{title}</h3>
          <p className="text-sm text-red-800/90 mt-1">{message}</p>
          {onRetry && (
            <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
              Retry
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-20 rounded-card bg-gradient-to-r from-civic-border/40 via-white to-civic-border/40 animate-pulse border border-civic-border"
        />
      ))}
    </div>
  );
}

/* ================= Accessible ConfirmDialog ================= */

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  busy = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'danger' | 'secondary';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-civic-forest/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <Card className="w-full max-w-lg p-6 shadow-elevated">
        <div className="flex items-start justify-between gap-3">
          <h2 id="confirm-dialog-title" className="text-lg font-bold text-civic-text">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-civic-muted hover:bg-civic-soft"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {description && <p className="text-sm text-civic-muted mt-2">{description}</p>}
        {children && <div className="mt-4">{children}</div>}
        <div className="flex justify-end gap-2.5 mt-6">
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} onClick={onConfirm} disabled={busy}>
            {busy ? 'Processing…' : confirmLabel}
          </Button>
        </div>
      </Card>
    </div>
  );
}

/* ================= Banners & Gates ================= */

export function DemoModeBanner({ compact = false }: { compact?: boolean }) {
  if (env.apiMode !== 'mock') return null;
  return (
    <div
      className={cn(
        'bg-civic-gold-soft border border-civic-gold/50 text-amber-950 flex items-center gap-2',
        compact ? 'px-2.5 py-1 rounded-full text-[11px] font-semibold' : 'px-4 py-2 text-xs font-medium rounded-lg',
      )}
      role="note"
    >
      <span className="w-2 h-2 rounded-full bg-amber-600 shrink-0" aria-hidden="true" />
      <span>
        {compact
          ? 'Demo Mode · Simulated Data'
          : 'Demo Mode: Model Town data, receipts, and financial balances are fictional and simulated locally. No real money is collected or transferred.'}
      </span>
    </div>
  );
}

export function PermissionGate({
  user,
  permission,
  fallback = null,
  children,
}: {
  user: UserProfile | null | undefined;
  permission: Permission;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  return can(user, permission) ? <>{children}</> : <>{fallback}</>;
}

/* ================= Activity Timeline ================= */

export function ActivityTimeline({
  items,
}: {
  items: Array<{ id: string; title: string; subtitle?: string; timestamp: string; badge?: string }>;
}) {
  if (!items.length) {
    return <p className="text-sm text-civic-muted">No recorded activity yet.</p>;
  }
  return (
    <ol className="relative border-l border-civic-border ml-2 space-y-4">
      {items.map((item) => (
        <li key={item.id} className="pl-5 relative">
          <span
            className="w-2.5 h-2.5 rounded-full bg-civic-emerald ring-4 ring-civic-soft absolute -left-[5.5px] top-1.5"
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-civic-text">{item.title}</p>
            {item.badge && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-civic-soft text-civic-emerald font-medium">
                {item.badge}
              </span>
            )}
          </div>
          {item.subtitle && <p className="text-xs text-civic-muted mt-0.5">{item.subtitle}</p>}
          <time className="text-[11px] text-civic-muted/80 block mt-0.5">
            {formatDateTime(item.timestamp)}
          </time>
        </li>
      ))}
    </ol>
  );
}
