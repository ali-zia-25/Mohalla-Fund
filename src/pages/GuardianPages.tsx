import React, { useState } from 'react';
import { Building2, CheckCircle2, History, Loader2, Settings, ShieldCheck, UserPlus, Users, XCircle } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  ActivityTimeline,
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '../components/ui';
import {
  useAuditEvents,
  useBlocks,
  useHouseholds,
  useMutations,
  usePolicy,
  useRequests,
  useUsers,
} from '../hooks/useQueries';
import { BLOCK_IDS, type BlockId, type Role } from '../types';
import { formatDate } from '../utils/format';

/* ================= Registration Requests ================= */

export function GuardianRegistrationsPage() {
  const { data: requests = [], isLoading } = useRequests();
  const { decideRegistration } = useMutations();
  const [blocks, setBlocks] = useState<Record<string, BlockId>>({});
  const [households, setHouseholds] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});

  return (
    <AppShell
      title="Registration Requests"
      breadcrumbs={[{ label: 'Guardian', to: '/app' }, { label: 'Registration Requests' }]}
    >
      <PageHeader
        eyebrow="FR-01 · Guardian Account Verification"
        title="Pending & Decided Registration Requests"
        description="Verify fictional resident household/block assignments or review vendor business requests. Never collects CNIC images."
      />
      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : requests.length ? (
        <div className="space-y-4">
          {requests.map((r) => (
            <Card key={r.id} className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-civic-text">{r.name}</h3>
                    <span className="text-[11px] uppercase font-semibold px-2 py-0.5 rounded bg-civic-soft text-civic-forest">
                      {r.type}
                    </span>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-xs text-civic-muted mt-1">
                    {r.email} · {r.phone} · Submitted {formatDate(r.createdAt)}
                  </p>
                </div>
              </div>

              {r.type === 'resident' ? (
                <p className="text-xs text-civic-text bg-civic-bg p-3 rounded-lg border border-civic-border">
                  Requested block: <strong>Block {r.requestedBlockId}</strong> · Info:{' '}
                  {r.householdInfo || 'None provided'}
                </p>
              ) : (
                <p className="text-xs text-civic-text bg-civic-bg p-3 rounded-lg border border-civic-border">
                  Contact: <strong>{r.contactPerson || '—'}</strong> · Service:{' '}
                  <strong>{r.serviceCategory || '—'}</strong> · Experience: {r.experience || '—'}
                </p>
              )}

              {r.rejectionReason && (
                <p className="text-xs text-civic-error">Rejection reason: {r.rejectionReason}</p>
              )}

              {r.status === 'pending' && (
                <div className="pt-3 border-t border-civic-border space-y-3">
                  {r.type === 'resident' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <FieldLabel htmlFor={`blk-${r.id}`}>Verified block</FieldLabel>
                        <Select
                          id={`blk-${r.id}`}
                          value={blocks[r.id] ?? r.requestedBlockId ?? 'B'}
                          onChange={(e) =>
                            setBlocks((p) => ({ ...p, [r.id]: e.target.value as BlockId }))
                          }
                        >
                          {BLOCK_IDS.map((b) => (
                            <option key={b} value={b}>Block {b}</option>
                          ))}
                        </Select>
                      </div>
                      <div>
                        <FieldLabel htmlFor={`hh-${r.id}`}>Verified household label</FieldLabel>
                        <Input
                          id={`hh-${r.id}`}
                          value={households[r.id] ?? ''}
                          onChange={(e) =>
                            setHouseholds((p) => ({ ...p, [r.id]: e.target.value }))
                          }
                          placeholder="e.g. D-07"
                        />
                      </div>
                    </div>
                  )}
                  <div>
                    <FieldLabel htmlFor={`rej-${r.id}`}>Rejection reason (if rejecting)</FieldLabel>
                    <Textarea
                      id={`rej-${r.id}`}
                      rows={2}
                      value={reasons[r.id] ?? ''}
                      onChange={(e) => setReasons((p) => ({ ...p, [r.id]: e.target.value }))}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <Button
                      size="sm"
                      disabled={decideRegistration.isPending}
                      onClick={() =>
                        decideRegistration.mutate({
                          id: r.id,
                          input: {
                            status: 'approved',
                            blockId: r.type === 'resident' ? blocks[r.id] ?? r.requestedBlockId ?? 'B' : undefined,
                            householdLabel: r.type === 'resident' ? households[r.id] || `${r.requestedBlockId || 'D'}-NEW` : undefined,
                          },
                        })
                      }
                    >
                      <CheckCircle2 className="w-4 h-4" /> Approve Request
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={!(reasons[r.id] || '').trim() || decideRegistration.isPending}
                      onClick={() =>
                        decideRegistration.mutate({
                          id: r.id,
                          input: { status: 'rejected', reason: reasons[r.id] },
                        })
                      }
                    >
                      <XCircle className="w-4 h-4" /> Reject with Reason
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<UserPlus className="w-6 h-6" />}
          title="No registration requests"
          description="Submitted resident and vendor registration requests appear here for verification."
        />
      )}
    </AppShell>
  );
}

/* ================= User & Vendor Management ================= */

export function GuardianUsersPage({ vendorsOnly = false }: { vendorsOnly?: boolean }) {
  const { data: users = [], isLoading } = useUsers();
  const { data: households = [] } = useHouseholds();
  const { assignUser } = useMutations();
  const [drafts, setDrafts] = useState<
    Record<string, { role: Exclude<Role, 'public'>; blockId: string; householdId: string; verificationStatus: 'verified' | 'pending' | 'rejected' | 'suspended' }>
  >({});

  const visible = vendorsOnly ? users.filter((u) => u.role === 'vendor') : users;

  return (
    <AppShell
      title={vendorsOnly ? 'Vendor Accounts' : 'User Management'}
      breadcrumbs={[
        { label: 'Guardian', to: '/app' },
        { label: vendorsOnly ? 'Vendor Accounts' : 'Users' },
      ]}
    >
      <PageHeader
        eyebrow="Guardian Role & Assignment Console"
        title={vendorsOnly ? 'Registered Vendor Accounts' : 'Users, Roles & Assignments'}
        description="Guardians cannot independently approve funding, release money, or erase financial history."
      />
      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="space-y-3">
          {visible.map((u) => {
            const d = drafts[u.id] ?? {
              role: u.role,
              blockId: u.blockId || '',
              householdId: u.householdId || '',
              verificationStatus: u.verificationStatus,
            };
            // A row is "vendor" if its DRAFT role is vendor (so switching the
            // Role dropdown to Vendor hides Block/Household immediately,
            // before Save is even clicked).
            const isVendorRow = d.role === 'vendor';

            // react-query mutations are shared across the whole list, so
            // `.isPending` alone can't tell us WHICH row is saving — it only
            // knows a save is in flight somewhere. `.variables` holds the
            // arguments of the most recent `.mutate()` call, so comparing
            // its userId to this row's id tells us whether THIS row is the
            // one currently saving.
            const isSavingThisRow =
              assignUser.isPending && assignUser.variables?.userId === u.id;

            return (
              <Card key={u.id} className="p-4 sm:p-5">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
                  <div className={`min-w-0 ${isVendorRow ? 'lg:col-span-5' : 'lg:col-span-3'}`}>
                    <p className="text-sm font-bold text-civic-text truncate">{u.name}</p>
                    <p className="text-xs text-civic-muted truncate">{u.email}</p>
                    <div className="mt-1">
                      <StatusBadge status={u.verificationStatus} />
                    </div>
                  </div>
                  <div className={isVendorRow ? 'lg:col-span-3' : 'lg:col-span-2'}>
                    <FieldLabel htmlFor={`role-${u.id}`}>Role</FieldLabel>
                    <Select
                      id={`role-${u.id}`}
                      value={d.role}
                      onChange={(e) =>
                        setDrafts((p) => ({
                          ...p,
                          [u.id]: { ...d, role: e.target.value as Exclude<Role, 'public'> },
                        }))
                      }
                    >
                      <option value="resident">Resident</option>
                      <option value="captain">Captain</option>
                      <option value="vendor">Vendor</option>
                      <option value="guardian">Guardian</option>
                    </Select>
                  </div>
                  {!isVendorRow && (
                    <>
                      <div className="lg:col-span-2">
                        <FieldLabel htmlFor={`ublk-${u.id}`}>Block</FieldLabel>
                        <Select
                          id={`ublk-${u.id}`}
                          value={d.blockId}
                          onChange={(e) =>
                            setDrafts((p) => ({ ...p, [u.id]: { ...d, blockId: e.target.value } }))
                          }
                        >
                          <option value="">Unassigned</option>
                          {BLOCK_IDS.map((b) => (
                            <option key={b} value={b}>Block {b}</option>
                          ))}
                        </Select>
                      </div>
                      <div className="lg:col-span-2">
                        <FieldLabel htmlFor={`uhh-${u.id}`}>Household</FieldLabel>
                        <Select
                          id={`uhh-${u.id}`}
                          value={d.householdId}
                          onChange={(e) =>
                            setDrafts((p) => ({ ...p, [u.id]: { ...d, householdId: e.target.value } }))
                          }
                        >
                          <option value="">None</option>
                          {households.map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.label} (Block {h.blockId})
                            </option>
                          ))}
                        </Select>
                      </div>
                    </>
                  )}
                  <div className={isVendorRow ? 'lg:col-span-3' : 'lg:col-span-2'}>
                    <FieldLabel htmlFor={`ust-${u.id}`}>Status</FieldLabel>
                    <Select
                      id={`ust-${u.id}`}
                      value={d.verificationStatus}
                      onChange={(e) =>
                        setDrafts((p) => ({
                          ...p,
                          [u.id]: {
                            ...d,
                            verificationStatus: e.target.value as 'verified' | 'pending' | 'rejected' | 'suspended',
                          },
                        }))
                      }
                    >
                      <option value="verified">Verified</option>
                      <option value="pending">Pending</option>
                      <option value="rejected">Rejected</option>
                      <option value="suspended">Suspended</option>
                    </Select>
                  </div>
                  <div className="lg:col-span-1">
                    <Button
                      size="sm"
                      className="w-full"
                      disabled={isSavingThisRow}
                      onClick={() =>
                        assignUser.mutate({
                          userId: u.id,
                          input: {
                            role: d.role,
                            blockId: isVendorRow ? null : ((d.blockId || null) as BlockId | null),
                            householdId: isVendorRow ? null : (d.householdId || null),
                            verificationStatus: d.verificationStatus,
                          },
                        })
                      }
                    >
                      {isSavingThisRow ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}

/* ================= Blocks & Households ================= */

export function GuardianHouseholdsPage() {
  const { data: blocks = [] } = useBlocks();
  const { data: households = [], isLoading } = useHouseholds();
  const { createHousehold, verifyHousehold } = useMutations();
  const [label, setLabel] = useState('');
  const [blockId, setBlockId] = useState<BlockId>('B');

  return (
    <AppShell
      title="Blocks & Households"
      breadcrumbs={[{ label: 'Guardian', to: '/app' }, { label: 'Blocks & Households' }]}
    >
      <PageHeader
        eyebrow="Model Town Registry"
        title="Blocks & Verified Households"
        description="Manage verified household units for one-confirmation-per-household integrity."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {blocks.map((b) => (
          <Card key={b.id} className="p-4 space-y-1">
            <div className="flex items-center gap-2 text-civic-emerald">
              <Building2 className="w-4 h-4" />
              <h3 className="text-sm font-bold text-civic-text">{b.name}</h3>
            </div>
            <p className="text-xs text-civic-muted">{b.description}</p>
            <p className="text-xs font-semibold text-civic-forest pt-1 tabular-nums">
              {households.filter((h) => h.blockId === b.id && h.verified).length} verified households
            </p>
          </Card>
        ))}
      </div>

      <Card className="p-5 mb-6 space-y-3">
        <h2 className="text-sm font-bold text-civic-text">Add Fictional Household</h2>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <FieldLabel htmlFor="nh-label">Label</FieldLabel>
            <Input
              id="nh-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. B-08"
            />
          </div>
          <div>
            <FieldLabel htmlFor="nh-blk">Block</FieldLabel>
            <Select id="nh-blk" value={blockId} onChange={(e) => setBlockId(e.target.value as BlockId)}>
              {BLOCK_IDS.map((b) => (
                <option key={b} value={b}>Block {b}</option>
              ))}
            </Select>
          </div>
          <Button
            disabled={!label.trim() || createHousehold.isPending}
            onClick={() =>
              createHousehold.mutate(
                { label: label.trim(), blockId, verified: true },
                { onSuccess: () => setLabel('') },
              )
            }
          >
            Add Verified Household
          </Button>
        </div>
      </Card>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[500px]">
            <thead>
              <tr className="border-b border-civic-border text-civic-muted">
                <th className="py-2 px-3">Household</th>
                <th className="py-2 px-3">Block</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-civic-border/70">
              {households.map((h) => (
                <tr key={h.id}>
                  <td className="py-2.5 px-3 font-semibold text-civic-text">{h.label}</td>
                  <td className="py-2.5 px-3">Block {h.blockId}</td>
                  <td className="py-2.5 px-3">
                    <StatusBadge status={h.verified ? 'verified' : 'pending'} />
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        verifyHousehold.mutate({ householdId: h.id, verified: !h.verified })
                      }
                    >
                      {h.verified ? 'Unverify' : 'Verify'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </AppShell>
  );
}

/* ================= Audit History ================= */

export function GuardianAuditPage() {
  const { data: events = [], isLoading } = useAuditEvents();

  return (
    <AppShell
      title="Audit History"
      breadcrumbs={[{ label: 'Guardian', to: '/app' }, { label: 'Audit History' }]}
    >
      <PageHeader
        eyebrow="Accountability Log"
        title="Platform Audit History"
        description="Chronological log of demo account, governance, ledger, evidence, and dispute events."
      />
      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : events.length ? (
        <Card className="p-5 sm:p-6">
          <ActivityTimeline
            items={events.map((ev) => ({
              id: ev.id,
              title: ev.summary,
              subtitle: `${ev.actorRole.toUpperCase()} (${ev.actorId})${ev.reason ? ` — Reason: ${ev.reason}` : ''}`,
              timestamp: ev.createdAt,
              badge: ev.action,
            }))}
          />
        </Card>
      ) : (
        <EmptyState
          icon={<History className="w-6 h-6" />}
          title="No audit events"
          description="Actions performed in Model Town appear here."
        />
      )}
    </AppShell>
  );
}

/* ================= Configurable Governance Policy Settings ================= */

export function GuardianSettingsPage() {
  const { data: policy, isLoading } = usePolicy();
  const { updatePolicy } = useMutations();
  const [draft, setDraft] = useState<{
    confirmations?: string;
    archiveDays?: string;
    minVotes?: string;
    capApprovals?: string;
    biddingPct?: string;
  }>({});

  const confirmations = draft.confirmations ?? String(policy?.confirmationsRequired ?? 5);
  const archiveDays = draft.archiveDays ?? String(policy?.archiveAfterDays ?? 14);
  const minVotes = draft.minVotes ?? String(policy?.minResidentVotesForMajority ?? 2);
  const capApprovals = draft.capApprovals ?? String(policy?.requiredCaptainApprovals ?? 2);
  const biddingPct = draft.biddingPct ?? String(policy?.biddingThresholdPercent ?? 70);

  return (
    <AppShell
      title="Governance Settings"
      breadcrumbs={[{ label: 'Guardian', to: '/app' }, { label: 'Settings' }]}
    >
      <PageHeader
        eyebrow="Configurable Pilot Baseline (Not Finalized Production Policy)"
        title="Governance Threshold Settings"
        description="Pending team decisions such as election/rotation, legal custody, and verification policy are documented in docs/open-decisions.md."
      />
      {isLoading ? (
        <LoadingSkeleton rows={2} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-2 text-civic-emerald">
              <Settings className="w-5 h-5" />
              <h2 className="text-base font-bold text-civic-text">Proposed Demo Defaults</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="p-conf">Confirmations required</FieldLabel>
                <Input id="p-conf" inputMode="numeric" value={confirmations} onChange={(e) => setDraft((d) => ({ ...d, confirmations: e.target.value }))} />
              </div>
              <div>
                <FieldLabel htmlFor="p-arch">Archive after (days)</FieldLabel>
                <Input id="p-arch" inputMode="numeric" value={archiveDays} onChange={(e) => setDraft((d) => ({ ...d, archiveDays: e.target.value }))} />
              </div>
              <div>
                <FieldLabel htmlFor="p-votes">Min ballots for majority</FieldLabel>
                <Input id="p-votes" inputMode="numeric" value={minVotes} onChange={(e) => setDraft((d) => ({ ...d, minVotes: e.target.value }))} />
              </div>
              <div>
                <FieldLabel htmlFor="p-caps">Required Captain approvals</FieldLabel>
                <Input id="p-caps" inputMode="numeric" value={capApprovals} onChange={(e) => setDraft((d) => ({ ...d, capApprovals: e.target.value }))} />
              </div>
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="p-bid">Bidding unlock threshold (% receipt-confirmed)</FieldLabel>
                <Input id="p-bid" inputMode="numeric" value={biddingPct} onChange={(e) => setDraft((d) => ({ ...d, biddingPct: e.target.value }))} />
              </div>
            </div>
            <Button
              disabled={updatePolicy.isPending}
              onClick={() =>
                updatePolicy.mutate({
                  confirmationsRequired: Math.max(1, Number(confirmations) || 5),
                  archiveAfterDays: Math.max(1, Number(archiveDays) || 14),
                  minResidentVotesForMajority: Math.max(1, Number(minVotes) || 2),
                  requiredCaptainApprovals: Math.max(1, Number(capApprovals) || 2),
                  biddingThresholdPercent: Math.min(100, Math.max(1, Number(biddingPct) || 70)),
                })
              }
            >
              Save Demo Policy
            </Button>
          </Card>

          <Card className="p-6 space-y-3">
            <div className="flex items-center gap-2 text-civic-forest">
              <ShieldCheck className="w-5 h-5" />
              <h2 className="text-base font-bold text-civic-text">Open Decisions Pending Approval</h2>
            </div>
            <ul className="text-xs text-civic-muted space-y-2 list-disc pl-5 leading-relaxed">
              <li>Committee selection, tenure, and rotation rules (no unapproved election algorithm implemented).</li>
              <li>Household verification evidence policy for production (no CNIC upload in MVP demo).</li>
              <li>Legal fund custody & third-party payment rails (demo uses simulated append-only ledger only).</li>
              <li>Receipt verification duty & dispute tribunal expansion (deferred 3-Captain tribunal).</li>
              <li>Manual utility coordination P1 promotion & FastAPI REST contract confirmation.</li>
            </ul>
          </Card>
        </div>
      )}
    </AppShell>
  );
}

/* Re-export icon reference used in dashboard */
export { Users };