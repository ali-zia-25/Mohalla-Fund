import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Logo } from '../components/shared/Logo';
import {
  Button,
  Card,
  DemoModeBanner,
  FieldLabel,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '../components/ui';
import { env } from '../config/env';
import { useCurrentUser, useDemoAccounts, useMutations } from '../hooks/useQueries';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../policies/permissions';
import { residentRegistrationSchema, vendorRegistrationSchema } from '../schemas';
import { BLOCK_IDS, type BlockId } from '../types';

function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-civic-bg flex flex-col">
      <header className="px-4 sm:px-8 h-16 flex items-center justify-between border-b border-civic-border bg-white">
        <Link to="/">
          <Logo variant="dark" />
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-civic-emerald hover:text-civic-forest"
        >
          <ArrowLeft className="w-4 h-4" /> Back to home
        </Link>
      </header>
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-2xl space-y-4">
          <DemoModeBanner />
          {children}
        </div>
      </main>
    </div>
  );
}

/* ================= LoginPage ================= */

export function LoginPage() {
  const navigate = useNavigate();
  const { data: demoAccounts = [] } = useDemoAccounts();
  const { loginDemo, loginCredentials } = useMutations();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function handleCredentialSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    loginCredentials.mutate(
      { email, password },
      {
        onSuccess: () => navigate('/app'),
        onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Login failed.'),
      },
    );
  }

  function handleDemoLogin(userId: string) {
    setErrorMsg(null);
    loginDemo.mutate(userId, {
      onSuccess: () => navigate('/app'),
      onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Demo sign-in failed.'),
    });
  }

  return (
    <AuthFrame>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        <Card className="p-6 md:col-span-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-civic-emerald">
                Sign In
              </p>
              <h1 className="text-xl font-bold text-civic-text mt-1">Welcome back</h1>
              <p className="text-xs text-civic-muted mt-1">
                {env.apiMode === 'mock'
                  ? 'Enter a fictional demo email or pick a role account on the right.'
                  : 'Sign in with your verified Mohalla Fund account.'}
              </p>
            </div>

            <form onSubmit={handleCredentialSubmit} className="space-y-3.5">
              <div>
                <FieldLabel htmlFor="login-email" required>
                  Email
                </FieldLabel>
                <Input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ayesha.demo@modeltown.test"
                  autoComplete="email"
                />
              </div>
              <div>
                <FieldLabel htmlFor="login-password" required>
                  Password
                </FieldLabel>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPwd ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-civic-muted hover:text-civic-text p-1"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              {errorMsg && (
                <p className="text-xs text-civic-error font-medium" role="alert">
                  {errorMsg}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={loginCredentials.isPending}>
                {loginCredentials.isPending ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>
          </div>

          <div className="pt-4 border-t border-civic-border text-xs text-civic-muted space-y-1.5">
            <p>
              Need an account?{' '}
              <Link to="/register" className="font-semibold text-civic-emerald hover:underline">
                Register (Resident / Vendor)
              </Link>
            </p>
            <p>
              <Link to="/transparency" className="text-civic-forest hover:underline">
                Continue as Public Visitor →
              </Link>
            </p>
          </div>
        </Card>

        {env.apiMode === 'mock' ? (
          <Card className="p-6 md:col-span-7 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-civic-emerald">
                  Demo Mode Only
                </p>
                <h2 className="text-lg font-bold text-civic-text mt-0.5">
                  Demo Account Selector
                </h2>
                <p className="text-xs text-civic-muted mt-1">
                  Fictional profiles isolated from production auth. Disabled automatically in REST mode.
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-civic-emerald shrink-0" />
            </div>

            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  disabled={loginDemo.isPending}
                  onClick={() => handleDemoLogin(acc.id)}
                  className="w-full text-left p-3 rounded-xl border border-civic-border bg-white hover:border-civic-emerald hover:bg-civic-soft/40 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-civic-text">{acc.name}</span>
                      <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-civic-soft text-civic-forest">
                        {ROLE_LABELS[acc.role]}
                        {acc.blockId ? ` · Block ${acc.blockId}` : ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-civic-muted truncate mt-0.5">{acc.email}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-civic-emerald shrink-0" />
                </button>
              ))}
            </div>
          </Card>
        ) : (
          <Card className="p-6 md:col-span-7 flex flex-col justify-center items-start gap-3">
            <ShieldCheck className="w-7 h-7 text-civic-emerald" />
            <h2 className="text-lg font-bold text-civic-text">Production REST Mode Active</h2>
            <p className="text-sm text-civic-muted">
              Demo account switching is disabled in REST mode. Sign in using your backend-verified
              credentials.
            </p>
          </Card>
        )}
      </div>
    </AuthFrame>
  );
}

/* ================= RegisterPage ================= */

export function RegisterPage() {
  const [accountType, setAccountType] = useState<'resident' | 'vendor'>('resident');
  const navigate = useNavigate();
  const { submitRegistration } = useMutations();
  const [formError, setFormError] = useState<string | null>(null);

  const residentForm = useForm({
    resolver: zodResolver(residentRegistrationSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      requestedBlockId: 'B' as BlockId,
      householdInfo: '',
      password: '',
      confirmPassword: '',
    },
  });

  const vendorForm = useForm({
    resolver: zodResolver(vendorRegistrationSchema),
    defaultValues: {
      businessName: '',
      contactPerson: '',
      email: '',
      phone: '',
      serviceCategory: '',
      experience: '',
      password: '',
      confirmPassword: '',
    },
  });

  function onResidentSubmit(values: {
    name: string;
    email: string;
    phone: string;
    requestedBlockId: BlockId;
    householdInfo: string;
  }) {
    setFormError(null);
    submitRegistration.mutate(
      {
        type: 'resident',
        name: values.name,
        email: values.email,
        phone: values.phone,
        requestedBlockId: values.requestedBlockId,
        householdInfo: values.householdInfo,
      },
      {
        onSuccess: () => navigate('/pending'),
        onError: (err) => setFormError(err instanceof Error ? err.message : 'Submission failed.'),
      },
    );
  }

  function onVendorSubmit(values: {
    businessName: string;
    contactPerson: string;
    email: string;
    phone: string;
    serviceCategory: string;
    experience: string;
  }) {
    setFormError(null);
    submitRegistration.mutate(
      {
        type: 'vendor',
        name: values.businessName,
        businessName: values.businessName,
        contactPerson: values.contactPerson,
        email: values.email,
        phone: values.phone,
        serviceCategory: values.serviceCategory,
        experience: values.experience,
      },
      {
        onSuccess: () => navigate('/pending'),
        onError: (err) => setFormError(err instanceof Error ? err.message : 'Submission failed.'),
      },
    );
  }

  return (
    <AuthFrame>
      <Card className="p-6 sm:p-8 space-y-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-civic-emerald">
            Account Registration
          </p>
          <h1 className="text-2xl font-bold text-civic-text mt-1">Request a Model Town account</h1>
          <p className="text-xs text-civic-muted mt-1">
            Use fictional details in Demo Mode. Passwords are validated in the form and never saved.
            Guardians verify household and block assignments before granting verified permissions.
            Users cannot self-assign Captain or Guardian privileges.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 bg-civic-bg rounded-xl border border-civic-border">
          {(['resident', 'vendor'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setAccountType(t);
                setFormError(null);
              }}
              className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors ${
                accountType === t
                  ? 'bg-civic-forest text-white shadow-sm'
                  : 'text-civic-muted hover:text-civic-text'
              }`}
            >
              {t === 'resident' ? 'Resident Registration' : 'Vendor Registration'}
            </button>
          ))}
        </div>

        {accountType === 'resident' ? (
          <form onSubmit={residentForm.handleSubmit(onResidentSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="reg-name" required>Full name</FieldLabel>
                <Input id="reg-name" {...residentForm.register('name')} placeholder="e.g. Tariq Ali" />
                {residentForm.formState.errors.name && (
                  <p className="text-xs text-civic-error mt-1">{residentForm.formState.errors.name.message}</p>
                )}
              </div>
              <div>
                <FieldLabel htmlFor="reg-block" required>Requested block</FieldLabel>
                <Select id="reg-block" {...residentForm.register('requestedBlockId')}>
                  {BLOCK_IDS.map((b) => (
                    <option key={b} value={b}>Block {b}</option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="reg-email" required>Email</FieldLabel>
                <Input id="reg-email" type="email" {...residentForm.register('email')} placeholder="fictional@modeltown.test" />
                {residentForm.formState.errors.email && (
                  <p className="text-xs text-civic-error mt-1">{residentForm.formState.errors.email.message}</p>
                )}
              </div>
              <div>
                <FieldLabel htmlFor="reg-phone" required>Phone (fictional)</FieldLabel>
                <Input id="reg-phone" type="tel" {...residentForm.register('phone')} placeholder="+92-300-0000999" />
                {residentForm.formState.errors.phone && (
                  <p className="text-xs text-civic-error mt-1">{residentForm.formState.errors.phone.message}</p>
                )}
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="reg-hh" required hint="No CNIC images collected in this demo.">
                Household verification information
              </FieldLabel>
              <Textarea id="reg-hh" rows={2} {...residentForm.register('householdInfo')} placeholder="e.g. Fictional household B-14 near corner park" />
              {residentForm.formState.errors.householdInfo && (
                <p className="text-xs text-civic-error mt-1">{residentForm.formState.errors.householdInfo.message}</p>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="reg-pwd" required>Password</FieldLabel>
                <Input id="reg-pwd" type="password" {...residentForm.register('password')} autoComplete="new-password" />
                {residentForm.formState.errors.password && (
                  <p className="text-xs text-civic-error mt-1">{residentForm.formState.errors.password.message}</p>
                )}
              </div>
              <div>
                <FieldLabel htmlFor="reg-cpwd" required>Confirm password</FieldLabel>
                <Input id="reg-cpwd" type="password" {...residentForm.register('confirmPassword')} autoComplete="new-password" />
                {residentForm.formState.errors.confirmPassword && (
                  <p className="text-xs text-civic-error mt-1">{residentForm.formState.errors.confirmPassword.message}</p>
                )}
              </div>
            </div>
            {formError && <p className="text-xs text-civic-error font-medium" role="alert">{formError}</p>}
            <Button type="submit" className="w-full" disabled={submitRegistration.isPending}>
              {submitRegistration.isPending ? 'Submitting…' : 'Submit Resident Registration'}
            </Button>
          </form>
        ) : (
          <form onSubmit={vendorForm.handleSubmit(onVendorSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="ven-biz" required>Business / contractor name</FieldLabel>
                <Input id="ven-biz" {...vendorForm.register('businessName')} placeholder="e.g. Horizon Civil Works" />
                {vendorForm.formState.errors.businessName && (
                  <p className="text-xs text-civic-error mt-1">{vendorForm.formState.errors.businessName.message}</p>
                )}
              </div>
              <div>
                <FieldLabel htmlFor="ven-contact" required>Contact person</FieldLabel>
                <Input id="ven-contact" {...vendorForm.register('contactPerson')} />
              </div>
              <div>
                <FieldLabel htmlFor="ven-email" required>Business email</FieldLabel>
                <Input id="ven-email" type="email" {...vendorForm.register('email')} />
                {vendorForm.formState.errors.email && (
                  <p className="text-xs text-civic-error mt-1">{vendorForm.formState.errors.email.message}</p>
                )}
              </div>
              <div>
                <FieldLabel htmlFor="ven-phone" required>Phone (fictional)</FieldLabel>
                <Input id="ven-phone" type="tel" {...vendorForm.register('phone')} />
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="ven-cat" required>Service category</FieldLabel>
              <Input id="ven-cat" {...vendorForm.register('serviceCategory')} placeholder="e.g. Road & Sewerage Repair" />
            </div>
            <div>
              <FieldLabel htmlFor="ven-exp" required>Relevant experience</FieldLabel>
              <Textarea id="ven-exp" rows={2} {...vendorForm.register('experience')} />
              {vendorForm.formState.errors.experience && (
                <p className="text-xs text-civic-error mt-1">{vendorForm.formState.errors.experience.message}</p>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="ven-pwd" required>Password</FieldLabel>
                <Input id="ven-pwd" type="password" {...vendorForm.register('password')} autoComplete="new-password" />
              </div>
              <div>
                <FieldLabel htmlFor="ven-cpwd" required>Confirm password</FieldLabel>
                <Input id="ven-cpwd" type="password" {...vendorForm.register('confirmPassword')} autoComplete="new-password" />
                {vendorForm.formState.errors.confirmPassword && (
                  <p className="text-xs text-civic-error mt-1">{vendorForm.formState.errors.confirmPassword.message}</p>
                )}
              </div>
            </div>
            {formError && <p className="text-xs text-civic-error font-medium" role="alert">{formError}</p>}
            <Button type="submit" className="w-full" disabled={submitRegistration.isPending}>
              {submitRegistration.isPending ? 'Submitting…' : 'Submit Vendor Registration'}
            </Button>
          </form>
        )}

        <p className="text-xs text-civic-muted text-center">
          Already have a demo account?{' '}
          <Link to="/login" className="font-semibold text-civic-emerald hover:underline">
            Return to login
          </Link>
        </p>
      </Card>
    </AuthFrame>
  );
}

export function PendingVerificationPage() {
  return (
    <AuthFrame>
      <Card className="p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-civic-soft text-civic-emerald flex items-center justify-center">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-bold text-civic-text">Registration pending verification</h1>
        <p className="text-sm text-civic-muted max-w-md mx-auto">
          Your fictional registration request has been saved locally. Sign in as{' '}
          <strong>Demo Guardian</strong> to inspect, approve with a verified block & household, or
          reject the request with a reason.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link to="/login">
            <Button>Go to Login & Demo Selector</Button>
          </Link>
          <Link to="/transparency">
            <Button variant="outline">Browse Public Transparency</Button>
          </Link>
        </div>
      </Card>
    </AuthFrame>
  );
}

export function UnauthorizedPage() {
  return (
    <AuthFrame>
      <Card className="p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 text-civic-error flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-bold text-civic-text">Access denied</h1>
        <p className="text-sm text-civic-muted max-w-md mx-auto">
          Your current role does not have permission to open this page. Frontend route guards mirror
          authorization checks enforced inside the service adapter.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link to="/app">
            <Button>Return to My Dashboard</Button>
          </Link>
          <Link to="/login">
            <Button variant="outline">Switch Demo Account</Button>
          </Link>
        </div>
      </Card>
    </AuthFrame>
  );
}

export function ProfilePage() {
  const { data: user } = useCurrentUser();
  if (!user) return null;
  return (
    <AppShell
      title="Profile"
      breadcrumbs={[{ label: 'Dashboard', to: '/app' }, { label: 'Profile' }]}
    >
      <PageHeader
        eyebrow="Account & Permissions"
        title={user.name}
        description="Your current verified assignment and access scope in Model Town."
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-civic-text">Account Summary</h2>
            <StatusBadge status={user.verificationStatus} />
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-civic-muted">Role</dt>
              <dd className="font-semibold text-civic-text mt-0.5">{ROLE_LABELS[user.role]}</dd>
            </div>
            <div>
              <dt className="text-xs text-civic-muted">Assigned Block</dt>
              <dd className="font-semibold text-civic-text mt-0.5">
                {user.blockId ? `Block ${user.blockId}` : 'Not assigned'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-civic-muted">Household ID</dt>
              <dd className="font-mono text-xs font-semibold text-civic-text mt-1">
                {user.householdId || 'N/A'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-civic-muted">Email</dt>
              <dd className="font-medium text-civic-text mt-0.5 break-all">{user.email}</dd>
            </div>
            {user.businessName && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-civic-muted">Business Name</dt>
                <dd className="font-semibold text-civic-text mt-0.5">{user.businessName}</dd>
              </div>
            )}
          </dl>
        </Card>
        <Card className="p-6 space-y-3">
          <div className="flex items-center gap-2 text-civic-emerald">
            <UserCheck className="w-5 h-5" />
            <h2 className="text-base font-bold text-civic-text">Role Scope</h2>
          </div>
          <p className="text-sm text-civic-muted leading-relaxed">
            {ROLE_DESCRIPTIONS[user.role]}
          </p>
          <p className="text-xs text-civic-muted p-3 rounded-lg bg-civic-bg border border-civic-border">
            Role and household assignments can only be updated by a Guardian. Modifying browser
            storage does not represent production authorization.
          </p>
        </Card>
      </div>
    </AppShell>
  );
}
