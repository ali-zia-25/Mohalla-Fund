import { beforeEach, describe, expect, it } from 'vitest';
import { mockService } from '../services/mock';
import { resetMockClock } from '../services/mock/storage';
import { can } from '../policies/permissions';

beforeEach(async () => {
  localStorage.clear();
  resetMockClock();
  await mockService.demo.resetAll();
});

describe('FR-01 Authentication & Role-Based Access Control', () => {
  it('prevents self-registering as captain or guardian', async () => {
    await expect(
      mockService.registrations.submit({
        type: 'captain' as unknown as 'resident',
        name: 'Rogue',
        email: 'rogue@modeltown.test',
        phone: '+923000000000',
      }),
    ).rejects.toThrow();
  });

  it('persists registration requests without storing passwords and lets Guardian verify', async () => {
    const req = await mockService.registrations.submit({
      type: 'resident',
      name: 'Sana Test',
      email: 'sana.test@modeltown.test',
      phone: '+923000000999',
      requestedBlockId: 'D',
      householdInfo: 'Fictional household D-12',
    });
    expect(req.status).toBe('pending');
    expect((req as unknown as Record<string, unknown>).password).toBeUndefined();

    // Resident cannot decide registrations
    await mockService.auth.loginDemo('res-ayesha');
    await expect(
      mockService.registrations.decide(req.id, { status: 'approved', blockId: 'D', householdLabel: 'D-12' }),
    ).rejects.toMatchObject({ status: 403 });

    // Guardian approves resident and creates verified household
    await mockService.auth.loginDemo('guardian-1');
    const result = await mockService.registrations.decide(req.id, {
      status: 'approved',
      blockId: 'D',
      householdLabel: 'D-12',
    });
    expect(result.request.status).toBe('approved');
    expect(result.user?.role).toBe('resident');
    expect(result.user?.blockId).toBe('D');
    expect(result.user?.verificationStatus).toBe('verified');

    // Duplicate decision rejected
    await expect(
      mockService.registrations.decide(req.id, { status: 'rejected', reason: 'Late' }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('rejects registration without reason and rejects duplicate emails', async () => {
    const req = await mockService.registrations.submit({
      type: 'vendor',
      name: 'Test Builder',
      email: 'builder@modeltown.test',
      phone: '+923001111111',
      serviceCategory: 'Road',
      experience: 'Five years local work.',
    });
    await expect(
      mockService.registrations.submit({
        type: 'vendor',
        name: 'Dup Builder',
        email: 'BUILDER@modeltown.test',
        phone: '+923001111112',
      }),
    ).rejects.toMatchObject({ status: 409 });

    await mockService.auth.loginDemo('guardian-1');
    await expect(
      mockService.registrations.decide(req.id, { status: 'rejected', reason: '' }),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('denies resident access to captain mutations and unverified accounts', async () => {
    await mockService.auth.loginDemo('res-ayesha');
    await expect(
      mockService.issues.assignSeverity('iss-4', 'High', 'Trying override'),
    ).rejects.toMatchObject({ status: 403 });
    await expect(mockService.guardian.listUsers()).rejects.toMatchObject({ status: 403 });

    const resident = await mockService.auth.getCurrentUser();
    expect(can(resident, 'issue:report')).toBe(true);
    expect(can(resident, 'milestone:approve_release')).toBe(false);
    expect(can({ ...resident!, verificationStatus: 'pending' }, 'issue:report')).toBe(false);
  });

  it('blocks Guardian from approving funding or releasing money independently', async () => {
    await mockService.auth.loginDemo('guardian-1');
    await expect(
      mockService.issues.approveFunding('iss-2', 'Trying guardian override'),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      mockService.milestones.approveRelease('ms-proj-1', 'Trying override'),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      mockService.milestones.recordDisbursement('ms-proj-1', { reference: 'FAKE' }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('blocks public visitors from accessing private endpoints', async () => {
    await mockService.auth.logout();
    await expect(mockService.guardian.listUsers()).rejects.toMatchObject({ status: 401 });
    await expect(mockService.guardian.listAuditEvents()).rejects.toMatchObject({ status: 401 });
    await expect(
      mockService.issues.create({
        title: 'Unauthorized report',
        description: 'Should fail without login session.',
        category: 'Road',
        blockId: 'A',
        reportedSeverity: 'Low',
        lat: 31.487,
        lng: 74.316,
        estimatedBudgetPkr: null,
      }),
    ).rejects.toMatchObject({ status: 401 });
  });
});
