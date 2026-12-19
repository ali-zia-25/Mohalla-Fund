import { beforeEach, describe, expect, it } from 'vitest';
import { mockService } from '../services/mock';
import { DEMO_IMG_AFTER, DEMO_IMG_BEFORE, DEMO_IMG_DURING } from '../services/mock/seed';
import { resetMockClock } from '../services/mock/storage';
import { computeProjectFinancials } from '../policies/governance';

beforeEach(async () => {
  localStorage.clear();
  resetMockClock();
  await mockService.demo.resetAll();
});

describe('FR-12, FR-13, FR-14 Full Work Diary, Evidence, Dispute Freeze & Settlement Lifecycle', () => {
  it('completes a full Rs. 50,000 project lifecycle with all guards enforced', async () => {
    // 1. Fund proj-1 to Rs. 50,000 confirmed
    await mockService.auth.loginDemo('cap-omar');
    await mockService.projects.recordReceipt({
      projectId: 'proj-1',
      sourceType: 'csr',
      amountPkr: 20000,
      privateReceiptRef: 'DEMO-CSR-TOPUP-20K',
      publicDescription: 'CSR top-up completing funding goal.',
    });

    // 2. Vendor Ali submits Rs. 48,000 affordable bid
    await mockService.auth.loginDemo('ven-ali');
    const bid = await mockService.projects.submitBid({
      projectId: 'proj-1',
      pricePkr: 48000,
      durationDays: 5,
      proposal: 'Replace 3 LED fixtures, wiring, and dusk sensors.',
    });

    // 3. Two distinct-block Captains (A & B, outside Block C) select Ali
    await mockService.auth.loginDemo('cap-omar'); // Block A
    await mockService.projects.approveVendorSelection('proj-1', bid.id, 'Affordable quote and fast schedule.');
    await mockService.auth.loginDemo('cap-tariq'); // Block B
    const sel = await mockService.projects.approveVendorSelection('proj-1', bid.id, 'Confirmed second selection approval.');
    expect(sel.project.status).toBe('vendor_selected');

    const ms = (await mockService.milestones.list('proj-1'))[0];

    // 4. Unassigned vendor CANNOT upload evidence
    await mockService.auth.loginDemo('ven-crescent');
    await expect(
      mockService.milestones.uploadEvidence({
        milestoneId: ms.id,
        type: 'before',
        imageDataUrl: DEMO_IMG_BEFORE,
        description: 'Unauthorized upload',
        captureDate: null,
        captureLocation: null,
      }),
    ).rejects.toMatchObject({ status: 403 });

    // 5. Assigned vendor uploads BEFORE only -> Captain approval MUST fail due to missing during/after
    await mockService.auth.loginDemo('ven-ali');
    await mockService.milestones.uploadEvidence({
      milestoneId: ms.id,
      type: 'before',
      imageDataUrl: DEMO_IMG_BEFORE,
      description: 'Before repair state',
      captureDate: null,
      captureLocation: null,
    });

    // Vendor CANNOT approve own evidence
    await expect(
      mockService.milestones.reviewEvidence(ms.id, 'approve', 'Self-approve'),
    ).rejects.toMatchObject({ status: 403 });

    await mockService.auth.loginDemo('cap-omar');
    await expect(
      mockService.milestones.reviewEvidence(ms.id, 'approve', 'Missing photos'),
    ).rejects.toMatchObject({ status: 409, code: 'MISSING_EVIDENCE' });

    // 6. Upload DURING and AFTER
    await mockService.auth.loginDemo('ven-ali');
    await mockService.milestones.uploadEvidence({
      milestoneId: ms.id,
      type: 'during',
      imageDataUrl: DEMO_IMG_DURING,
      description: 'During wiring replacement',
      captureDate: '2026-12-16',
      captureLocation: null,
    });
    await mockService.milestones.uploadEvidence({
      milestoneId: ms.id,
      type: 'after',
      imageDataUrl: DEMO_IMG_AFTER,
      description: 'After installation working',
      captureDate: '2026-12-17',
      captureLocation: null,
    });

    // 7. Dual Captain evidence approval
    await mockService.auth.loginDemo('cap-omar');
    await mockService.milestones.reviewEvidence(ms.id, 'approve', 'Evidence clear (1/2).');
    await mockService.auth.loginDemo('cap-tariq');
    const evDone = await mockService.milestones.reviewEvidence(ms.id, 'approve', 'Evidence verified (2/2).');
    expect(evDone.milestone.status).toBe('evidence_approved');

    // 8. Resident files a DISPUTE -> MUST IMMEDIATELY freeze release approvals!
    await mockService.auth.loginDemo('res-ayesha');
    const dispute = await mockService.disputes.submit({
      projectId: 'proj-1',
      category: 'incomplete_work',
      reason: 'One lamp flickering',
      description: 'Observed flickering light on eastern walkway after dusk.',
    });
    expect((await mockService.projects.get('proj-1'))?.status).toBe('disputed');

    await mockService.auth.loginDemo('cap-omar');
    await expect(
      mockService.milestones.approveRelease(ms.id, 'Trying release while disputed'),
    ).rejects.toMatchObject({ status: 409, code: 'DISPUTE_OPEN' });

    // Guardian can route dispute, cannot resolve or release
    await mockService.auth.loginDemo('guardian-1');
    await mockService.disputes.routeByGuardian(dispute.id, 'Assigned to Block A/B Captains.');

    // Non-conflicted Captain resolves dispute -> resumes prior state
    await mockService.auth.loginDemo('cap-omar');
    await mockService.disputes.resolveByCaptain(dispute.id, 'Vendor tightened junction; lamp steady.');
    expect((await mockService.projects.get('proj-1'))?.status).toBe('evidence_submitted');

    // 9. Dual Captain Release Approval (does NOT automatically disburse!)
    await mockService.milestones.approveRelease(ms.id, 'Release ok (1/2).');
    await mockService.auth.loginDemo('cap-tariq');
    const rel = await mockService.milestones.approveRelease(ms.id, 'Release ok (2/2).');
    expect(rel.milestone.status).toBe('release_approved');

    // Project CANNOT complete before recorded settlement
    await expect(mockService.milestones.completeProject('proj-1')).rejects.toMatchObject({
      status: 409,
    });

    // Check disbursement has NOT happened yet
    const midFin = computeProjectFinancials(
      50000,
      50000,
      await mockService.projects.listLedger('proj-1'),
    );
    expect(midFin.disbursedPkr).toBe(0);

    // 10. Separate Simulated Disbursement (idempotent & non-duplicable)
    const disb = await mockService.milestones.recordDisbursement(ms.id, {
      reference: 'DEMO-SETTLE-001',
      idempotencyKey: 'key-settle-001',
    });
    expect(disb.milestone.status).toBe('settled');

    await expect(
      mockService.milestones.recordDisbursement(ms.id, { reference: 'DEMO-SETTLE-DUP' }),
    ).rejects.toMatchObject({ status: 409 });

    // 11. Complete Project & verify ledger reconciliation
    const completed = await mockService.milestones.completeProject('proj-1');
    expect(completed.status).toBe('completed');

    const finalFin = computeProjectFinancials(
      50000,
      50000,
      await mockService.projects.listLedger('proj-1'),
    );
    expect(finalFin.receiptConfirmedPkr).toBe(50000);
    expect(finalFin.disbursedPkr).toBe(48000);
    expect(finalFin.availableBalancePkr).toBe(2000);
  });
});
