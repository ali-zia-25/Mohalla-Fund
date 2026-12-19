import React, { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, CheckCircle2, Crosshair, MapPin, ShieldCheck } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { FileUploader } from '../components/shared/FileUploader';
import {
  Button,
  Card,
  FieldLabel,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
  Textarea,
} from '../components/ui';
import { useCurrentUser, useMutations } from '../hooks/useQueries';
import { issueReportSchema, type IssueReportFormValues } from '../schemas';
import { SEED_BLOCKS } from '../services/mock/seed';
import { BLOCK_IDS, ISSUE_CATEGORIES, SEVERITY_LEVELS } from '../types';
import { hasPrivateContact, sanitizePublicText } from '../utils/privacy';

const LazyIssueMap = lazy(() => import('../components/maps/IssueMap'));

const DRAFT_KEY = 'mohalla_fund_issue_draft_v1';

export function ReportIssuePage() {
  const { data: user } = useCurrentUser();
  const { createIssue } = useMutations();
  const navigate = useNavigate();

  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const defaultBlock = user?.blockId ?? 'B';
  const blockCenter = SEED_BLOCKS.find((b) => b.id === defaultBlock) ?? SEED_BLOCKS[1];

  const form = useForm<IssueReportFormValues>({
    resolver: zodResolver(issueReportSchema),
    defaultValues: {
      title: '',
      description: '',
      category: 'Sewerage',
      blockId: defaultBlock,
      reportedSeverity: 'Medium',
      locationNote: '',
      estimatedBudgetPkr: '',
      lat: blockCenter.centerLat,
      lng: blockCenter.centerLng,
    },
  });

  // Restore safe text draft (never persists image blobs in sessionStorage)
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<IssueReportFormValues>;
        form.reset({ ...form.getValues(), ...parsed });
      }
    } catch {
      // ignore corrupted draft
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const watched = useWatch({ control: form.control });
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(watched));
    } catch {
      // ignore storage errors
    }
  }, [watched]);

  const titleWarning = hasPrivateContact(watched.title);
  const descWarning = hasPrivateContact(watched.description);
  const isSafetyCritical = watched.reportedSeverity === 'Safety-Critical';
  const currentLat = watched.lat ?? blockCenter.centerLat;
  const currentLng = watched.lng ?? blockCenter.centerLng;

  function handleBlockChange(blockId: (typeof BLOCK_IDS)[number]) {
    form.setValue('blockId', blockId);
    const b = SEED_BLOCKS.find((x) => x.id === blockId);
    if (b) {
      form.setValue('lat', b.centerLat);
      form.setValue('lng', b.centerLng);
    }
  }

  function requestCurrentLocation() {
    if (!navigator.geolocation) {
      setGeoMessage('Geolocation is not supported in this browser. Pin manually on the map.');
      return;
    }
    setGeoMessage('Requesting location permission…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        form.setValue('lat', Number(pos.coords.latitude.toFixed(5)));
        form.setValue('lng', Number(pos.coords.longitude.toFixed(5)));
        setGeoMessage('Location captured. Please verify the pin is inside your selected block.');
      },
      () => {
        setGeoMessage('Location access denied or unavailable. Use the map or coordinate inputs manually.');
      },
      { timeout: 8000 },
    );
  }

  function onSubmit(values: IssueReportFormValues) {
    setSubmitError(null);
    const budgetInt = values.estimatedBudgetPkr ? Number(values.estimatedBudgetPkr) : null;
    createIssue.mutate(
      {
        title: values.title,
        description: values.description,
        category: values.category,
        blockId: values.blockId,
        reportedSeverity: values.reportedSeverity,
        lat: values.lat,
        lng: values.lng,
        locationNote: values.locationNote,
        estimatedBudgetPkr: budgetInt && Number.isSafeInteger(budgetInt) ? budgetInt : null,
        imageDataUrl,
      },
      {
        onSuccess: (created) => {
          try {
            sessionStorage.removeItem(DRAFT_KEY);
          } catch {
            // ignore
          }
          navigate(`/issues/${created.id}`, { state: { newlyCreated: true } });
        },
        onError: (err) => {
          setSubmitError(err instanceof Error ? err.message : 'Failed to submit report.');
        },
      },
    );
  }

  return (
    <AppShell
      title="Report an Issue"
      breadcrumbs={[{ label: 'Overview', to: '/app' }, { label: 'Report an Issue' }]}
    >
      <PageHeader
        eyebrow="FR-02 · Open Register Submission"
        title="Report a neighbourhood issue"
        description="Submit an infrastructure problem in a shared public space. Reported severity is distinct from committee-assigned official severity."
      />

      <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 space-y-5">
          <Card className="p-5 sm:p-6 space-y-5">
            <h2 className="text-base font-bold text-civic-text border-b border-civic-border pb-3">
              Issue Details
            </h2>

            <div>
              <FieldLabel htmlFor="issue-title" required>
                Issue title
              </FieldLabel>
              <Input
                id="issue-title"
                {...form.register('title')}
                placeholder="e.g. Sewerage overflow on Block B main lane"
              />
              {form.formState.errors.title && (
                <p className="text-xs text-civic-error mt-1" role="alert">
                  {form.formState.errors.title.message}
                </p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="issue-desc" required>
                Description
              </FieldLabel>
              <Textarea
                id="issue-desc"
                rows={4}
                {...form.register('description')}
                placeholder="Describe what happened and how it affects shared public access. Avoid phone numbers, emails, or exact private house addresses."
              />
              {form.formState.errors.description && (
                <p className="text-xs text-civic-error mt-1" role="alert">
                  {form.formState.errors.description.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="issue-category" required>
                  Category
                </FieldLabel>
                <Select id="issue-category" {...form.register('category')}>
                  {ISSUE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="issue-block" required>
                  Assigned block
                </FieldLabel>
                <Select
                  id="issue-block"
                  value={watched.blockId}
                  onChange={(e) => handleBlockChange(e.target.value as (typeof BLOCK_IDS)[number])}
                >
                  {BLOCK_IDS.map((b) => (
                    <option key={b} value={b}>Block {b}</option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel
                  htmlFor="issue-severity"
                  required
                  hint="Your estimate — committee assigns official severity during triage."
                >
                  Resident-reported severity
                </FieldLabel>
                <Select id="issue-severity" {...form.register('reportedSeverity')}>
                  {SEVERITY_LEVELS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="issue-budget" hint="Optional whole PKR estimate">
                  Estimated repair budget (PKR)
                </FieldLabel>
                <Input
                  id="issue-budget"
                  inputMode="numeric"
                  {...form.register('estimatedBudgetPkr')}
                  placeholder="e.g. 50000"
                />
                {form.formState.errors.estimatedBudgetPkr && (
                  <p className="text-xs text-civic-error mt-1" role="alert">
                    {form.formState.errors.estimatedBudgetPkr.message}
                  </p>
                )}
              </div>
            </div>

            {isSafetyCritical && (
              <div
                className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-3"
                role="alert"
              >
                <AlertTriangle className="w-5 h-5 text-civic-error shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">Safety-Critical Warning</p>
                  <p>
                    Mohalla Fund is <strong>not an emergency response service</strong>. If anyone is
                    in immediate danger, contact local emergency or utility services immediately.
                    Submitting a Safety-Critical report allows urgent committee review without
                    waiting for 5 confirmations, but never automatically approves funding.
                  </p>
                </div>
              </div>
            )}

            <FileUploader
              label="Issue photo (optional)"
              value={imageDataUrl}
              onChange={setImageDataUrl}
            />

            {/* Public privacy preview */}
            <div className="p-4 rounded-xl bg-civic-soft/60 border border-civic-emerald/20 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-civic-forest">
                <ShieldCheck className="w-4 h-4 text-civic-emerald" />
                Public Open Register Preview
              </div>
              <p className="text-xs font-semibold text-civic-text">
                {sanitizePublicText(watched.title, 'Community issue reported')}
              </p>
              <p className="text-xs text-civic-muted">
                {sanitizePublicText(
                  watched.description,
                  'Details withheld because this text may contain personal contact information.',
                )}
              </p>
              {(titleWarning || descWarning) && (
                <p className="text-xs font-medium text-civic-warning pt-1">
                  Detected possible phone, email, or CNIC pattern — remove personal contact details
                  before publishing publicly.
                </p>
              )}
            </div>

            {submitError && (
              <p className="text-sm font-medium text-civic-error" role="alert">
                {submitError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-civic-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  form.reset();
                  setImageDataUrl(null);
                  sessionStorage.removeItem(DRAFT_KEY);
                }}
              >
                Clear draft
              </Button>
              <Button type="submit" size="lg" disabled={createIssue.isPending}>
                <CheckCircle2 className="w-4 h-4" />
                {createIssue.isPending ? 'Submitting Report…' : 'Submit Issue Report'}
              </Button>
            </div>
          </Card>
        </div>

        {/* Location Picker Column */}
        <div className="xl:col-span-5 space-y-4">
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-civic-border pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-civic-emerald" />
                <h2 className="text-base font-bold text-civic-text">Pin Location</h2>
              </div>
              <Button variant="outline" size="sm" onClick={requestCurrentLocation}>
                <Crosshair className="w-3.5 h-3.5" /> Use GPS
              </Button>
            </div>

            <p className="text-xs text-civic-muted">
              Click on the map to place an approximate public location pin inside Model Town. Public
              maps automatically round coordinates for privacy.
            </p>

            {geoMessage && (
              <p className="text-xs text-civic-info bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                {geoMessage}
              </p>
            )}

            <Suspense fallback={<LoadingSkeleton rows={2} />}>
              <LazyIssueMap
                selectedPosition={[currentLat, currentLng]}
                onPickPosition={([lat, lng]) => {
                  form.setValue('lat', lat);
                  form.setValue('lng', lng);
                }}
                heightClass="h-[320px]"
              />
            </Suspense>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="lat-input">Latitude</FieldLabel>
                <Input
                  id="lat-input"
                  type="number"
                  step="any"
                  value={currentLat}
                  onChange={(e) => form.setValue('lat', Number(e.target.value))}
                />
              </div>
              <div>
                <FieldLabel htmlFor="lng-input">Longitude</FieldLabel>
                <Input
                  id="lng-input"
                  type="number"
                  step="any"
                  value={currentLng}
                  onChange={(e) => form.setValue('lng', Number(e.target.value))}
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="loc-note" hint="Avoid exact house numbers">
                Public landmark note (optional)
              </FieldLabel>
              <Input
                id="loc-note"
                {...form.register('locationNote')}
                placeholder="e.g. Corner beside community park gate"
              />
            </div>
          </Card>
        </div>
      </form>
    </AppShell>
  );
}
