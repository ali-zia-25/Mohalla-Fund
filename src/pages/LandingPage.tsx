import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Eye,
  FilePlus2,
  Lock,
  MapPin,
  ShieldCheck,
  Users,
  Vote,
  Wallet,
} from 'lucide-react';
import { PublicShell } from '../components/layout/AppShell';
import { ProjectCard } from '../components/shared/DomainCards';
import { Button, Card, EmptyState, FundingProgress, StatusBadge } from '../components/ui';
import { useTransparency } from '../hooks/useQueries';
import { formatPkr } from '../utils/format';

const FAQS = [
  {
    q: 'Does Mohalla Fund collect real money right now?',
    a: 'No. This is an interactive demonstration for fictional Model Town. All pledges, receipts, and disbursements are simulated locally with zero real payment gateways or bank transfers.',
  },
  {
    q: 'Why can’t residents vote on funding for their own block?',
    a: 'To prevent conflict of interest, residents confirm issues inside their own block to show local impact, while funding votes and Captain approvals come from other blocks.',
  },
  {
    q: 'Does a pledge immediately unlock vendor bidding?',
    a: 'No. Only receipt-confirmed simulated funds count toward the 70% bidding threshold (for example, Rs. 35,000 confirmed for a Rs. 50,000 project). Unconfirmed pledges stay separate.',
  },
  {
    q: 'How is resident privacy protected on public pages?',
    a: 'Public pages withhold phone numbers, emails, household IDs, exact street addresses, private receipt numbers, and unreviewed photos, while map pins are rounded to approximate areas.',
  },
];

function NeighbourhoodIllustration() {
  return (
    <svg
      viewBox="0 0 360 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-auto rounded-xl bg-civic-forest-dark/45 border border-white/10 p-2"
      aria-hidden="true"
    >
      <path d="M12 92H348" stroke="#D4B36B" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
      <rect x="28" y="48" width="52" height="44" rx="4" fill="#1B604B" stroke="#E6F1EB" strokeOpacity="0.4" />
      <path d="M22 50L54 28L86 50" stroke="#D4B36B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="47" y="66" width="14" height="26" rx="2" fill="#E6F1EB" fillOpacity="0.85" />
      <rect x="104" y="38" width="60" height="54" rx="4" fill="#24765C" stroke="#E6F1EB" strokeOpacity="0.4" />
      <rect x="116" y="50" width="12" height="12" rx="2" fill="#FBF6EA" />
      <rect x="140" y="50" width="12" height="12" rx="2" fill="#FBF6EA" />
      <rect x="128" y="70" width="12" height="22" rx="2" fill="#123D32" />
      <circle cx="204" cy="64" r="16" fill="#24765C" fillOpacity="0.7" />
      <path d="M204 62V92" stroke="#D4B36B" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="236" y="44" width="56" height="48" rx="4" fill="#1B604B" stroke="#E6F1EB" strokeOpacity="0.4" />
      <path d="M230 46L264 24L298 46" stroke="#D4B36B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="256" y="66" width="16" height="26" rx="2" fill="#E6F1EB" fillOpacity="0.85" />
      <circle cx="322" cy="40" r="6" fill="#D4B36B" />
      <path d="M322 46V92" stroke="#E6F1EB" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function LandingPage() {
  const { data: snapshot } = useTransparency();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const issueCount = snapshot?.issues.length ?? 4;
  const projects = snapshot?.projects ?? [];
  const confirmedTotal = snapshot?.totalConfirmedPkr ?? 0;

  return (
    <PublicShell>
      {/* Hero */}
      <section className="relative bg-civic-forest text-white overflow-hidden">
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 22%, #D4B36B 0%, transparent 42%), radial-gradient(circle at 82% 72%, #24765C 0%, transparent 48%)',
          }}
          aria-hidden="true"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-civic-gold">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Fictional Model Town Civic-Tech Pilot Demo
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold text-white leading-[1.15] tracking-tight">
              Build Better Neighbourhoods,{' '}
              <span className="text-civic-gold">Together.</span>
            </h1>
            <p className="text-base text-emerald-50/90 max-w-lg leading-relaxed">
              Report street issues, vote across blocks, and track every rupee of local repairs in the
              open.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/report">
                <Button size="lg" variant="gold">
                  <FilePlus2 className="w-4 h-4" /> Report an Issue
                </Button>
              </Link>
              <Link to="/transparency">
                <Button
                  size="lg"
                  variant="outline"
                  className="bg-white/10 text-white border-white/25 hover:bg-white/20 hover:border-white/40"
                >
                  Explore Projects <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
            <div className="pt-2 max-w-md">
              <NeighbourhoodIllustration />
            </div>
            <p className="text-xs text-emerald-100/75">
              Together, we build better neighbourhoods. · Simulated demo only — no real money is
              collected.
            </p>
          </div>

          {/* Live Demo Snapshot Card */}
          <div className="lg:col-span-5">
            <div className="bg-white text-civic-text rounded-2xl p-5 sm:p-6 shadow-2xl border border-civic-border space-y-5">
              <div className="flex items-center justify-between border-b border-civic-border pb-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-civic-emerald">
                    Live Demo Snapshot
                  </p>
                  <h2 className="text-base font-bold text-civic-forest">Model Town · 4 Blocks</h2>
                </div>
                <span className="text-[11px] px-2.5 py-1 rounded-full bg-civic-gold-soft text-amber-900 font-semibold border border-civic-gold/50">
                  Simulated Only
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-civic-bg border border-civic-border">
                  <p className="text-[11px] text-civic-muted font-medium">Open Register</p>
                  <p className="text-2xl font-bold text-civic-forest tabular-nums mt-1">
                    {issueCount}
                  </p>
                  <p className="text-[11px] text-civic-muted mt-0.5">Tracked issues</p>
                </div>
                <div className="p-3.5 rounded-xl bg-civic-bg border border-civic-border">
                  <p className="text-[11px] text-civic-muted font-medium">Open Projects</p>
                  <p className="text-2xl font-bold text-civic-emerald tabular-nums mt-1">
                    {projects.length}
                  </p>
                  <p className="text-[11px] text-civic-muted mt-0.5">Approved repairs</p>
                </div>
                <div className="col-span-2 p-4 rounded-xl bg-civic-soft border border-civic-emerald/25">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-civic-forest font-semibold">
                      Receipt-Confirmed Funds (Simulated)
                    </p>
                    <span className="text-[10px] font-medium text-civic-muted">Not real money</span>
                  </div>
                  <p className="text-2xl font-bold text-civic-forest tabular-nums mt-1">
                    {formatPkr(confirmedTotal)}
                  </p>
                  <p className="text-[11px] text-civic-muted mt-1">
                    Recorded ledger balance only — excludes unconfirmed pledges.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1 border-t border-civic-border">
                <Link
                  to="/explore"
                  className="inline-flex items-center gap-1.5 font-semibold text-civic-emerald hover:text-civic-forest py-1"
                >
                  <MapPin className="w-3.5 h-3.5" /> Open Community Map
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1 font-semibold text-civic-forest hover:text-civic-emerald py-1"
                >
                  Try Demo Accounts <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Core Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-civic-emerald mb-1.5">
            Built on Shared Visibility
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-civic-text">
            Three open records anyone in your mohalla can verify.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              icon: ClipboardList,
              title: 'Open Register',
              subtitle: 'Issues, Confirmations & Votes',
              desc: 'Every reported problem, neighbour confirmation, cross-block ballot, and committee decision reason is visible in one place.',
              to: '/explore',
              cta: 'Browse Community Map',
            },
            {
              icon: Wallet,
              title: 'Open Wallet',
              subtitle: 'Clear Pledges & Confirmed Receipts',
              desc: 'Pledges stay separate from verified receipts. No hidden edits, and contractor bidding unlocks only at 70% confirmed funding.',
              to: '/transparency',
              cta: 'Inspect Open Wallet',
            },
            {
              icon: BookOpenCheck,
              title: 'Open Work Diary',
              subtitle: 'Work Photos & Milestone Sign-Off',
              desc: 'Contractors upload before, during, and after photos. Two Captains from other blocks review work before any release.',
              to: '/transparency',
              cta: 'View Work Diaries',
            },
          ].map(({ icon: Icon, title, subtitle, desc, to, cta }) => (
            <Card
              key={title}
              className="p-6 flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:border-civic-emerald/50 transition-all duration-150"
            >
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-xl bg-civic-soft text-civic-emerald flex items-center justify-center">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-civic-forest">{title}</h3>
                  <p className="text-xs font-medium text-civic-emerald mt-0.5">{subtitle}</p>
                </div>
                <p className="text-sm text-civic-muted leading-relaxed">{desc}</p>
              </div>
              <Link
                to={to}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-civic-emerald hover:text-civic-forest pt-2 border-t border-civic-border"
              >
                {cta} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </Card>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="scroll-mt-20 bg-white border-y border-civic-border py-14 sm:py-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-civic-emerald mb-1.5">
                How It Works
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-civic-text">
                From broken street to completed repair
              </h2>
            </div>
            <Link
              to="/login"
              className="text-sm font-semibold text-civic-emerald hover:text-civic-forest inline-flex items-center gap-1"
            >
              Walk through in Demo Mode <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="relative grid grid-cols-1 lg:grid-cols-4 gap-5">
            {[
              {
                step: '01',
                icon: MapPin,
                title: 'Report and Pin',
                desc: 'A verified resident reports the problem with a photo, severity level, and approximate map pin.',
              },
              {
                step: '02',
                icon: Users,
                title: 'Five Households Confirm',
                desc: 'Five independent households in the same block confirm the issue affects their lane.',
              },
              {
                step: '03',
                icon: Vote,
                title: 'Cross-Block Voting and Approval',
                desc: 'Residents in other blocks vote, and two Captains from other blocks approve the project.',
              },
              {
                step: '04',
                icon: CheckCircle2,
                title: 'Fund, Build and Settle',
                desc: 'Confirmed receipts unlock bidding at 70%; verified work photos unlock final settlement.',
              },
            ].map(({ step, icon: Icon, title, desc }, idx) => (
              <div key={step} className="relative flex lg:block gap-4">
                {/* Mobile vertical connector */}
                {idx < 3 && (
                  <div
                    className="lg:hidden absolute left-5 top-11 bottom-0 w-0.5 bg-civic-border"
                    aria-hidden="true"
                  />
                )}
                <div className="lg:hidden w-10 h-10 rounded-full bg-civic-forest text-civic-gold font-mono text-xs font-bold flex items-center justify-center shrink-0 z-10 mt-1">
                  {step}
                </div>
                <div className="flex-1 p-5 rounded-card bg-civic-bg border border-civic-border space-y-3 relative">
                  <div className="flex items-center justify-between">
                    <span className="hidden lg:inline-block text-xs font-mono font-bold text-civic-emerald bg-civic-soft px-2.5 py-0.5 rounded">
                      STEP {step}
                    </span>
                    <Icon className="w-4 h-4 text-civic-forest" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-civic-text">{title}</h3>
                  <p className="text-xs text-civic-muted leading-relaxed">{desc}</p>
                  {idx < 3 && (
                    <ArrowRight
                      className="hidden lg:block w-4 h-4 text-civic-emerald absolute -right-4 top-1/2 -translate-y-1/2 z-10 bg-white rounded-full"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Active Neighbourhood Projects (Adaptive Layout) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-civic-emerald mb-1.5">
              Public Project Preview
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-civic-text">
              Active neighbourhood projects
            </h2>
          </div>
          <Link to="/transparency">
            <Button variant="outline" size="sm">
              <Eye className="w-4 h-4" /> View Full Transparency Portal
            </Button>
          </Link>
        </div>

        {projects.length === 0 ? (
          <EmptyState
            icon={<Building2 className="w-6 h-6" />}
            title="No active projects yet"
            description="Approved neighbourhood issues appear here once two Captains from other blocks approve funding."
            action={
              <Link to="/explore">
                <Button variant="outline">Explore Reported Issues</Button>
              </Link>
            }
          />
        ) : projects.length === 1 ? (
          (() => {
            const p = projects[0];
            const f = p.financials;
            const remainingToUnlock = Math.max(0, f.biddingThresholdPkr - f.receiptConfirmedPkr);
            return (
              <Card className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center border-civic-emerald/25">
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold bg-civic-soft text-civic-emerald px-2.5 py-0.5 rounded">
                      {p.reference}
                    </span>
                    <span className="text-xs font-medium text-civic-muted">
                      Block {p.blockId} · {p.category}
                    </span>
                    <StatusBadge status={p.status} />
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-civic-forest">{p.title}</h3>
                  <p className="text-sm text-civic-muted leading-relaxed">{p.description}</p>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Link to={`/transparency/projects/${p.id}`}>
                      <Button>
                        Inspect Public Project <ArrowRight className="w-4 h-4" />
                      </Button>
                    </Link>
                    <Link to="/login">
                      <Button variant="outline">Pledge or Review in Demo</Button>
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-civic-bg rounded-xl p-5 border border-civic-border space-y-4">
                  <FundingProgress
                    goalPkr={f.fundingGoalPkr}
                    confirmedPkr={f.receiptConfirmedPkr}
                    pledgedPkr={f.pledgedPkr}
                  />
                  <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-civic-border">
                    <div>
                      <span className="text-civic-muted block">Pledged</span>
                      <strong className="text-civic-text tabular-nums">{formatPkr(f.pledgedPkr)}</strong>
                    </div>
                    <div>
                      <span className="text-civic-muted block">Receipt-Confirmed</span>
                      <strong className="text-civic-success tabular-nums">{formatPkr(f.receiptConfirmedPkr)}</strong>
                    </div>
                    <div>
                      <span className="text-civic-muted block">Simulated Released</span>
                      <strong className="text-civic-text tabular-nums">{formatPkr(f.disbursedPkr)}</strong>
                    </div>
                    <div>
                      <span className="text-civic-muted block">Available Recorded</span>
                      <strong className="text-civic-forest tabular-nums">{formatPkr(f.availableBalancePkr)}</strong>
                    </div>
                  </div>
                  {remainingToUnlock > 0 && (
                    <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      Needs <strong>{formatPkr(remainingToUnlock)}</strong> more in confirmed
                      receipts to reach the 70% bidding threshold.
                    </p>
                  )}
                </div>
              </Card>
            );
          })()
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {projects.slice(0, 3).map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                financials={project.financials}
                linkTo={`/transparency/projects/${project.id}`}
              />
            ))}
          </div>
        )}
      </section>

      {/* Accountability Section */}
      <section className="bg-civic-soft/75 border-y border-civic-border py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-civic-emerald">
              Built-in Accountability
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-civic-text">
              No single person can approve, pay, or hide funds.
            </h2>
            <p className="text-sm text-civic-muted leading-relaxed">
              Every rule is designed so neighbours from different blocks check one another before
              money is committed or work is marked complete.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/login">
                <Button variant="secondary">Launch Demo Workspace</Button>
              </Link>
              <Link to="/register">
                <Button variant="outline">Request Resident / Vendor Account</Button>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {[
              {
                icon: Lock,
                title: 'Conflict-of-Interest Lock',
                text: 'Residents and Captains cannot vote on or approve funding for their own block.',
              },
              {
                icon: ShieldCheck,
                title: 'Dual-Captain Approvals',
                text: 'Funding, vendor selection, work photos, and releases each need 2 Captains from other blocks.',
              },
              {
                icon: Building2,
                title: '70% Confirmed Threshold',
                text: 'Contractor bidding stays locked until verified receipts reach 70% of the goal.',
              },
              {
                icon: Eye,
                title: 'Privacy-Safe Public View',
                text: 'Phone numbers, emails, private receipts, and unreviewed photos are never shown publicly.',
              },
            ].map(({ icon: Icon, title, text }) => (
              <Card key={title} className="p-4 space-y-1.5">
                <Icon className="w-4 h-4 text-civic-emerald" aria-hidden="true" />
                <h3 className="text-sm font-bold text-civic-text">{title}</h3>
                <p className="text-xs text-civic-muted leading-relaxed">{text}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="text-center mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-civic-emerald mb-1.5">
            Frequently Asked Questions
          </p>
          <h2 className="text-2xl font-bold text-civic-text">How the pilot demo works</h2>
        </div>
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const expanded = openFaq === idx;
            return (
              <Card key={item.q} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(expanded ? null : idx)}
                  aria-expanded={expanded}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm text-civic-text hover:bg-civic-bg/60 transition-colors"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-civic-muted shrink-0 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
                  />
                </button>
                {expanded && (
                  <div className="px-5 pb-4 text-sm text-civic-muted leading-relaxed border-t border-civic-border/60 pt-3">
                    {item.a}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </section>
    </PublicShell>
  );
}
