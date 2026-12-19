import { beforeEach, describe, expect, it } from 'vitest';
import { mockService } from '../services/mock';
import { computeProjectFinancials } from '../policies/governance';
import { resetMockClock } from '../services/mock/storage';

beforeEach(async () => {
  localStorage.clear();
  resetMockClock();
  await mockService.demo.resetAll();
});

describe('FR-08, FR-09, FR-10, FR-11 Ledger Integrity, 70% Bidding Gate & Vendor Selection', () => {
  it('keeps pledges separate from receipt-confirmed funding and never double-counts matched pledge+receipt', async () => {
    const project = (await mockService.projects.get('proj-1'))!;
    const before = computeProjectFinancials(
      project.fundingGoalPkr,
      project.approvedBudgetPkr,
      await mockService.projects.listLedger('proj-1'),
    );
    expect(before.receiptConfirmedPkr).toBe(30000); // 15k matched citizen + 15k CSR
    expect(before.biddingThresholdPkr).toBe(35000);
    expect(before.biddingEligible).toBe(false);

    // Resident pledges Rs. 5,000 -> MUST NOT increase confirmed funds or unlock bidding!
    await mockService.auth.loginDemo('res-ayesha');
    const pledge = await mockService.projects.recordPledge({
      projectId: 'proj-1',
      amountPkr: 5000,
    });
    const afterPledge = computeProjectFinancials(
      project.fundingGoalPkr,
      project.approvedBudgetPkr,
      await mockService.projects.listLedger('proj-1'),
    );
    expect(afterPledge.receiptConfirmedPkr).toBe(30000);
    expect(afterPledge.biddingEligible).toBe(false);

    // Vendor bid MUST fail below 70%
    await mockService.auth.loginDemo('ven-ali');
    await expect(
      mockService.projects.submitBid({
        projectId: 'proj-1',
        pricePkr: 30000,
        durationDays: 5,
        proposal: 'Attempting bid before 70 percent threshold.',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'BIDDING_LOCKED' });

    // Record matched simulated receipt of Rs. 5,000 -> confirmed reaches EXACTLY Rs. 35,000 (70%)
    await mockService.auth.loginDemo('cap-omar');
    await mockService.projects.recordReceipt({
      projectId: 'proj-1',
      sourceType: 'citizen',
      amountPkr: 5000,
      relatedPledgeId: pledge.id,
      privateReceiptRef: 'DEMO-RCPT-MATCH-5K',
      publicDescription: 'Matched Rs. 5,000 pledge receipt.',
    });

    const afterReceipt = computeProjectFinancials(
      project.fundingGoalPkr,
      project.approvedBudgetPkr,
      await mockService.projects.listLedger('proj-1'),
    );
    expect(afterReceipt.receiptConfirmedPkr).toBe(35000); // NOT 40,000!
    expect(afterReceipt.biddingEligible).toBe(true);

    // Duplicate matching of the same pledge fails
    await expect(
      mockService.projects.recordReceipt({
        projectId: 'proj-1',
        sourceType: 'citizen',
        amountPkr: 5000,
        relatedPledgeId: pledge.id,
        privateReceiptRef: 'DEMO-RCPT-MATCH-DUP',
        publicDescription: 'Duplicate try.',
      }),
    ).rejects.toMatchObject({ status: 409 });

    // Now vendor bidding succeeds at exactly 70%
    await mockService.auth.loginDemo('ven-ali');
    const bid = await mockService.projects.submitBid({
      projectId: 'proj-1',
      pricePkr: 48000, // Exceeds currently confirmed Rs. 35,000!
      durationDays: 6,
      proposal: 'Full streetlight replacement scope across Block C playground.',
    });
    expect(bid.status).toBe('submitted');

    // Unaffordable vendor selection MUST fail (48,000 > 35,000 confirmed!)
    await mockService.auth.loginDemo('cap-omar');
    await expect(
      mockService.projects.approveVendorSelection('proj-1', bid.id, 'Trying unaffordable quote'),
    ).rejects.toMatchObject({ status: 409, code: 'INSUFFICIENT_CONFIRMED_FUNDS' });
  });

  it('supports append-only ledger corrections referencing the original entry', async () => {
    await mockService.auth.loginDemo('cap-omar');
    const corr = await mockService.projects.recordCorrection({
      projectId: 'proj-1',
      originalEntryId: 'led-3',
      amountPkr: -2000,
      publicDescription: 'Adjusted CSR receipt typo',
      reason: 'Entered Rs. 15,000 instead of Rs. 13,000 in simulation',
    });
    expect(corr.entryType).toBe('correction');
    expect(corr.relatedEntryId).toBe('led-3');

    const fin = computeProjectFinancials(
      50000,
      50000,
      await mockService.projects.listLedger('proj-1'),
    );
    expect(fin.receiptConfirmedPkr).toBe(28000);
    expect(fin.sourceBreakdown.csr).toBe(13000);
  });
});
