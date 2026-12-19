import React from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpenCheck,
  Briefcase,
  Building2,
  CheckSquare,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Eye,
  FilePlus2,
  Gavel,
  Hammer,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCircle,
  UserPlus,
  Users,
  Vote,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { env } from '../../config/env';
import { useCurrentUser, useMutations } from '../../hooks/useQueries';
import { ROLE_LABELS } from '../../policies/permissions';
import { useUiStore } from '../../stores/uiStore';
import type { Role } from '../../types';
import { cn } from '../../utils/format';
import { Logo } from '../shared/Logo';
import { Button, DemoModeBanner } from '../ui';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

function getSidebarItems(role: Exclude<Role, 'public'>): NavItem[] {
  switch (role) {
    case 'resident':
      return [
        { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
        { to: '/report', label: 'Report an Issue', icon: FilePlus2 },
        { to: '/map', label: 'Neighbourhood Map', icon: MapPin },
        { to: '/my-issues', label: 'My Issues', icon: ClipboardList },
        { to: '/confirmations', label: 'Confirmations', icon: CheckSquare },
        { to: '/voting', label: 'Community Voting', icon: Vote },
        { to: '/projects', label: 'Projects', icon: Building2 },
        { to: '/contributions', label: 'My Contributions', icon: Wallet },
        { to: '/disputes', label: 'Disputes', icon: AlertTriangle },
        { to: '/transparency', label: 'Transparency', icon: Eye },
        { to: '/profile', label: 'Profile', icon: UserCircle },
      ];
    case 'captain':
      return [
        { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
        { to: '/committee/review', label: 'Issue Review', icon: ClipboardCheck },
        { to: '/voting', label: 'Funding Decisions', icon: Vote },
        { to: '/projects', label: 'Projects', icon: Building2 },
        ...(env.enableUtilityCoordination
          ? [{ to: '/committee/utilities', label: 'Utility Checks (P1)', icon: Wrench }]
          : []),
        { to: '/committee/ledger', label: 'Ledger & Receipts', icon: Wallet },
        { to: '/committee/bids', label: 'Vendor Bids', icon: Gavel },
        { to: '/committee/evidence', label: 'Work Evidence', icon: BookOpenCheck },
        { to: '/committee/milestones', label: 'Milestones & Release', icon: ShieldCheck },
        { to: '/disputes', label: 'Disputes', icon: AlertTriangle },
        { to: '/transparency', label: 'Transparency', icon: Eye },
        { to: '/profile', label: 'Profile', icon: UserCircle },
      ];
    case 'vendor':
      return [
        { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
        { to: '/vendor/available', label: 'Available Projects', icon: Briefcase },
        { to: '/vendor/bids', label: 'My Bids', icon: Gavel },
        { to: '/vendor/assigned', label: 'Assigned Projects', icon: Hammer },
        { to: '/vendor/work-diary', label: 'Work Diary', icon: BookOpenCheck },
        { to: '/projects', label: 'All Projects', icon: Building2 },
        { to: '/disputes', label: 'Disputes', icon: AlertTriangle },
        { to: '/profile', label: 'Profile', icon: UserCircle },
      ];
    case 'guardian':
      return [
        { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
        { to: '/guardian/registrations', label: 'Registration Requests', icon: UserPlus },
        { to: '/guardian/users', label: 'User Management', icon: Users },
        { to: '/guardian/households', label: 'Blocks & Households', icon: Building2 },
        { to: '/guardian/vendors', label: 'Vendor Accounts', icon: Briefcase },
        { to: '/guardian/disputes', label: 'Dispute Routing', icon: AlertTriangle },
        { to: '/guardian/audit', label: 'Audit History', icon: History },
        { to: '/guardian/settings', label: 'Settings', icon: Settings },
        { to: '/transparency', label: 'Transparency', icon: Eye },
      ];
  }
}

export function AppShell({
  title,
  breadcrumbs,
  children,
}: {
  title: string;
  breadcrumbs?: Array<{ label: string; to?: string }>;
  children: React.ReactNode;
}) {
  const { data: user } = useCurrentUser();
  const { logout, resetDemo, loadWalkthrough } = useMutations();
  const {
    sidebarCollapsed,
    mobileDrawerOpen,
    globalSearch,
    toggleSidebar,
    setMobileDrawerOpen,
    setGlobalSearch,
  } = useUiStore();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null;

  const navItems = getSidebarItems(user.role);

  function handleLogout() {
    logout.mutate(undefined, {
      onSuccess: () => navigate('/'),
    });
  }

  function handleReset() {
    if (!window.confirm('Reset all local demo records back to the fresh Model Town seed?')) return;
    resetDemo.mutate(undefined, {
      onSuccess: () => navigate('/'),
    });
  }

  function handleWalkthrough() {
    if (!window.confirm('Load the pre-completed Block B Rs. 50,000 hackathon walkthrough snapshot?')) return;
    loadWalkthrough.mutate(undefined, {
      onSuccess: () => navigate('/transparency'),
    });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (location.pathname !== '/map' && location.pathname !== '/issues') {
      navigate('/issues');
    }
  }

  return (
    <div className="min-h-screen flex bg-civic-bg text-civic-text">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col bg-civic-forest text-white shrink-0 transition-all duration-200 border-r border-civic-forest-dark sticky top-0 h-screen',
          sidebarCollapsed ? 'w-[74px]' : 'w-[258px]',
        )}
        aria-label="Primary navigation"
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
          <Link to="/" className="min-w-0">
            <Logo variant="light" collapsed={sidebarCollapsed} />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {!sidebarCollapsed && (
            <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-100/50">
              {ROLE_LABELS[user.role]} Workspace
            </p>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={sidebarCollapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors min-h-[40px]',
                    isActive
                      ? 'bg-civic-emerald text-white shadow-sm'
                      : 'text-emerald-50/80 hover:bg-white/10 hover:text-white',
                    sidebarCollapsed && 'justify-center px-0',
                  )
                }
              >
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </div>

        <div className="p-3 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={toggleSidebar}
            className={cn(
              'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-emerald-100/75 hover:bg-white/10 hover:text-white transition-colors',
              sidebarCollapsed && 'justify-center px-0',
            )}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <>
                <PanelLeftClose className="w-4 h-4" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className={cn(
              'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-emerald-100/90 hover:bg-red-900/40 hover:text-white transition-colors',
              sidebarCollapsed && 'justify-center px-0',
            )}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Log out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-civic-forest/60 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="relative w-72 max-w-[85vw] bg-civic-forest text-white flex flex-col h-full shadow-2xl"
            aria-label="Mobile navigation drawer"
          >
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <Logo variant="light" />
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium min-h-[44px]',
                        isActive
                          ? 'bg-civic-emerald text-white'
                          : 'text-emerald-50/85 hover:bg-white/10',
                      )
                    }
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
            <div className="p-3 border-t border-white/10 space-y-1">
              {env.apiMode === 'mock' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      handleWalkthrough();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs text-civic-gold hover:bg-white/10"
                  >
                    <Sparkles className="w-4 h-4" /> Load Walkthrough Snapshot
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      handleReset();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs text-emerald-100 hover:bg-white/10"
                  >
                    <RotateCcw className="w-4 h-4" /> Reset Demo Data
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-white hover:bg-red-900/40"
              >
                <LogOut className="w-4 h-4" /> Log out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-civic-border px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-civic-text hover:bg-civic-soft min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              {breadcrumbs && breadcrumbs.length > 0 ? (
                <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1 text-xs text-civic-muted">
                  {breadcrumbs.map((b, idx) => (
                    <React.Fragment key={b.label}>
                      {idx > 0 && <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
                      {b.to ? (
                        <Link to={b.to} className="hover:text-civic-emerald truncate">
                          {b.label}
                        </Link>
                      ) : (
                        <span className="text-civic-text font-medium truncate">{b.label}</span>
                      )}
                    </React.Fragment>
                  ))}
                </nav>
              ) : (
                <span className="hidden sm:block text-sm font-semibold text-civic-text truncate">
                  {title}
                </span>
              )}
              <span className="sm:hidden text-sm font-bold text-civic-forest truncate block">
                {title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center relative">
              <Search className="w-4 h-4 text-civic-muted absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search issues…"
                aria-label="Search permitted records"
                className="w-48 xl:w-60 h-9 pl-9 pr-3 text-xs rounded-full bg-civic-bg border border-civic-border focus:outline-none focus:border-civic-emerald focus:bg-white transition-all"
              />
            </form>

            <div className="hidden xl:block">
              <DemoModeBanner compact />
            </div>

            {env.apiMode === 'mock' && (
              <div className="hidden sm:flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleWalkthrough}
                  title="Load completed Block B walkthrough snapshot"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                  <span className="hidden 2xl:inline">Walkthrough</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleReset}
                  title="Reset demo data to fresh Model Town seed"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden 2xl:inline">Reset</span>
                </Button>
              </div>
            )}

            <Link
              to="/profile"
              className="flex items-center gap-2.5 pl-2 pr-1 py-1 rounded-full hover:bg-civic-soft transition-colors"
              aria-label={`Profile for ${user.name}`}
            >
              <div className="w-8 h-8 rounded-full bg-civic-forest text-civic-gold font-bold text-xs flex items-center justify-center shrink-0">
                {user.name
                  .split(' ')
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join('')}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-xs font-semibold text-civic-text truncate max-w-[120px]">
                  {user.name}
                </div>
                <div className="text-[10px] text-civic-muted">
                  {ROLE_LABELS[user.role]}
                  {user.blockId ? ` · Block ${user.blockId}` : ''}
                </div>
              </div>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-civic-border h-16 px-2 flex items-center justify-around"
        aria-label="Quick mobile navigation"
      >
        <NavLink
          to="/app"
          end
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium min-w-[56px] min-h-[44px] rounded-lg',
              isActive ? 'text-civic-emerald' : 'text-civic-muted',
            )
          }
        >
          <LayoutDashboard className="w-5 h-5" />
          <span>Home</span>
        </NavLink>
        <NavLink
          to="/map"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium min-w-[56px] min-h-[44px] rounded-lg',
              isActive ? 'text-civic-emerald' : 'text-civic-muted',
            )
          }
        >
          <MapPin className="w-5 h-5" />
          <span>Map</span>
        </NavLink>
        {user.role === 'resident' ? (
          <NavLink
            to="/report"
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold min-w-[64px] min-h-[44px] px-2 rounded-xl bg-civic-emerald text-white shadow-sm -mt-3"
          >
            <FilePlus2 className="w-5 h-5" />
            <span>Report</span>
          </NavLink>
        ) : (
          <NavLink
            to="/projects"
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium min-w-[56px] min-h-[44px] rounded-lg',
                isActive ? 'text-civic-emerald' : 'text-civic-muted',
              )
            }
          >
            <Building2 className="w-5 h-5" />
            <span>Projects</span>
          </NavLink>
        )}
        <NavLink
          to="/transparency"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium min-w-[56px] min-h-[44px] rounded-lg',
              isActive ? 'text-civic-emerald' : 'text-civic-muted',
            )
          }
        >
          <Eye className="w-5 h-5" />
          <span>Open</span>
        </NavLink>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-civic-muted min-w-[56px] min-h-[44px] rounded-lg"
        >
          <Menu className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}

/* ================= Public Shell ================= */

export function PublicShell({ children }: { children: React.ReactNode }) {
  const { data: user } = useCurrentUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const publicLinks = [
    { to: '/', label: 'Home', match: (p: string) => p === '/' },
    { to: '/#how-it-works', label: 'How It Works', match: () => false, isHash: true },
    { to: '/explore', label: 'Community Map', match: (p: string) => p.startsWith('/explore') },
    { to: '/transparency', label: 'Transparency', match: (p: string) => p.startsWith('/transparency') },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-civic-bg text-civic-text">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-civic-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="shrink-0">
            <Logo variant="dark" />
          </Link>

          <nav className="hidden md:flex items-center gap-1 text-sm font-medium" aria-label="Public navigation">
            {publicLinks.map((item) => {
              const active = item.match(location.pathname);
              const classes = cn(
                'px-3 py-2 rounded-lg transition-colors',
                active
                  ? 'bg-civic-soft text-civic-forest font-semibold'
                  : 'text-civic-muted hover:text-civic-forest hover:bg-civic-bg',
              );
              return item.isHash ? (
                <a key={item.to} href={item.to} className={classes}>
                  {item.label}
                </a>
              ) : (
                <Link key={item.to} to={item.to} className={classes} aria-current={active ? 'page' : undefined}>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="hidden xl:block">
              <DemoModeBanner compact />
            </div>
            {user ? (
              <Button size="sm" onClick={() => navigate('/app')}>
                Open Dashboard
              </Button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden sm:inline-flex items-center justify-center min-h-[38px] text-sm font-medium text-civic-forest hover:text-civic-emerald px-2.5 py-1.5 rounded-lg hover:bg-civic-soft transition-colors"
                >
                  Login
                </Link>
                <Button size="sm" variant="secondary" onClick={() => navigate('/register')}>
                  Join Demo
                </Button>
              </>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close public menu' : 'Open public menu'}
              className="md:hidden p-2 rounded-lg text-civic-text hover:bg-civic-soft min-h-[42px] min-w-[42px] flex items-center justify-center"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-civic-border bg-white px-4 py-3 space-y-1">
            {publicLinks.map((item) => {
              const active = item.match(location.pathname);
              const classes = cn(
                'block px-3 py-2.5 rounded-lg text-sm font-medium min-h-[44px] flex items-center',
                active ? 'bg-civic-soft text-civic-forest font-semibold' : 'text-civic-text hover:bg-civic-bg',
              );
              return item.isHash ? (
                <a
                  key={item.to}
                  href={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={classes}
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={classes}
                >
                  {item.label}
                </Link>
              );
            })}
            {!user && (
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2.5 rounded-lg text-sm font-semibold text-civic-emerald hover:bg-civic-soft min-h-[44px] flex items-center"
              >
                Login / Switch Demo Account
              </Link>
            )}
          </div>
        )}
      </header>

      <div className="flex-1">{children}</div>

      <footer className="bg-civic-forest text-emerald-50 border-t border-civic-forest-dark mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <Logo variant="light" />
            <p className="text-sm text-emerald-100/80 max-w-md leading-relaxed">
              Together, we build better neighbourhoods. A transparent civic-tech demonstration for
              Model Town connecting residents, town committees, contractors, and Guardians.
            </p>
            <p className="text-xs text-civic-gold font-medium">
              Fictional demonstration only — no real money is collected or transferred.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-200/70 mb-3">
              Explore
            </h4>
            <ul className="space-y-2 text-sm text-emerald-50/85">
              <li><Link to="/" className="hover:text-civic-gold transition-colors">Home</Link></li>
              <li><a href="/#how-it-works" className="hover:text-civic-gold transition-colors">How It Works</a></li>
              <li><Link to="/explore" className="hover:text-civic-gold transition-colors">Community Map</Link></li>
              <li><Link to="/transparency" className="hover:text-civic-gold transition-colors">Transparency Portal</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-200/70 mb-3">
              Participate
            </h4>
            <ul className="space-y-2 text-sm text-emerald-50/85">
              <li><Link to="/login" className="hover:text-civic-gold transition-colors">Demo Sign In</Link></li>
              <li><Link to="/register" className="hover:text-civic-gold transition-colors">Request Account</Link></li>
              <li><Link to="/report" className="hover:text-civic-gold transition-colors">Report an Issue</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100/70">
            <span>© 2026 Mohalla Fund (Fictional Model Town Pilot Demo)</span>
            <span>Simulated Demo Environment</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
