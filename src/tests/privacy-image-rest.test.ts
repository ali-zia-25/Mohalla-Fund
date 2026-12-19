import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockService } from '../services/mock';
import { httpClient } from '../services/rest/client';
import { restService } from '../services/rest';
import { validateImageFile } from '../utils/image';
import { hasPrivateContact, sanitizePublicText, toPublicIssue } from '../utils/privacy';

beforeEach(async () => {
  localStorage.clear();
  vi.restoreAllMocks();
  await mockService.demo.resetAll();
});

describe('Privacy Allowlists, Image Validation & REST Adapter Integration', () => {
  it('detects emails, phone numbers, and CNIC patterns in public text', () => {
    expect(hasPrivateContact('Call me at 0300-1234567')).toBe(true);
    expect(hasPrivateContact('Email test@example.com please')).toBe(true);
    expect(hasPrivateContact('CNIC 35202-1234567-1')).toBe(true);
    expect(hasPrivateContact('Damaged road near park gate')).toBe(false);
    expect(sanitizePublicText('Call 0300-1234567', 'Withheld')).toBe('Withheld');
  });

  it('rounds coordinates and omits private fields from PublicIssue', async () => {
    const pub = toPublicIssue(
      {
        id: 'x',
        reference: 'MF-ISS-999',
        title: 'Leak near corner',
        description: 'Contact test@example.com for details',
        category: 'Water',
        blockId: 'D',
        reportedSeverity: 'High',
        officialSeverity: null,
        status: 'reported',
        lat: 31.483456,
        lng: 74.318777,
        estimatedBudgetPkr: 20000,
        imageDataUrl: 'data:image/jpeg;base64,secret',
        privacyReviewed: false,
        reporterId: 'secret-user',
        reporterHouseholdId: 'secret-hh',
        safetyExceptionRecorded: false,
        emergencyReferralRecorded: false,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
      [],
      [],
    );
    expect(pub.lat).toBe(31.483);
    expect(pub.lng).toBe(74.319);
    expect(pub.description).toContain('withheld');
    expect(pub).not.toHaveProperty('reporterId');
    expect(pub).not.toHaveProperty('reporterHouseholdId');
    expect(pub).not.toHaveProperty('imageDataUrl');
  });

  it('withholds private receipt references and unreviewed evidence images in public snapshot', async () => {
    const snapshot = await mockService.public.getTransparencySnapshot();
    const proj = snapshot.projects.find((p) => p.id === 'proj-1')!;
    expect(proj.ledger.length).toBeGreaterThan(0);
    for (const entry of proj.ledger) {
      expect(entry).not.toHaveProperty('privateReceiptRef');
      expect(entry).not.toHaveProperty('privateReceiptNote');
      expect(entry).not.toHaveProperty('donorUserId');
    }
  });

  it('rejects invalid image MIME types and oversized images', () => {
    expect(validateImageFile({ type: 'image/gif', size: 100 } as File)).toBeTruthy();
    expect(validateImageFile({ type: 'image/jpeg', size: 3 * 1024 * 1024 } as File)).toBeTruthy();
    expect(validateImageFile({ type: 'image/png', size: 0 } as File)).toBeTruthy();
    expect(validateImageFile({ type: 'image/webp', size: 5000 } as File)).toBeNull();
  });

  it('surfaces REST HTTP errors accurately without falling back to mock data', async () => {
    vi.spyOn(httpClient, 'request').mockRejectedValue({
      response: { status: 409, data: { detail: 'Conflict on server.' } },
    });
    await expect(
      restService.projects.recordReceipt({
        projectId: 'proj-1',
        sourceType: 'citizen',
        amountPkr: 1000,
        privateReceiptRef: 'REF-1',
        publicDescription: 'Receipt',
      }),
    ).rejects.toMatchObject({ status: 409, message: 'Conflict on server.' });
  });

  it('passes AbortSignal and Idempotency-Key through REST client', async () => {
    const spy = vi.spyOn(httpClient, 'request').mockResolvedValue({ data: { id: 'ok' } });
    const controller = new AbortController();
    await restService.milestones.recordDisbursement(
      'ms-1',
      { reference: 'REF-1', idempotencyKey: 'idem-123' },
      { signal: controller.signal },
    );
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: '/milestones/ms-1/settlements',
        signal: controller.signal,
        headers: expect.objectContaining({ 'Idempotency-Key': 'idem-123' }),
      }),
    );
  });
});
