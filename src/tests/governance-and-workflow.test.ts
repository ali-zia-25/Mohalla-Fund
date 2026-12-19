import { beforeEach, describe, expect, it } from 'vitest';
import { mockService } from '../services/mock';
import { resetMockClock, setMockClock } from '../services/mock/storage';
import { isEligibleForArchive, tallyAdvisoryVotes } from '../policies/governance';

beforeEach(async () => {
  localStorage.clear();
  resetMockClock();
  await mockService.demo.resetAll();
});

describe('FR-02, FR-04, FR-05, FR-06 Reporting, Confirmations, Triage & Cross-Block Voting', () => {
  it('creates a new sewerage report in reported status and records audit event', async () => {
    await mockService.auth.loginDemo('res-ayesha');
    const issue = await mockService.issues.create({
      title: 'Blocked drain near Block B lane 4',
      description: 'Standing wastewater affecting pedestrians near the shared corner.',
      category: 'Sewerage',
      blockId: 'B',
      reportedSeverity: 'Safety-Critical',
      lat: 31.4852,
      lng: 74.3261,
      estimatedBudgetPkr: 50000,
    });
    expect(issue.status).toBe('reported');
    expect(issue.officialSeverity).toBeNull();
    expect(issue.reference).toMatch(/^MF-ISS-/);

    // Reporter household cannot confirm its own issue
    await expect(mockService.issues.confirm(issue.id)).rejects.toMatchObject({ status: 403 });
  });

  it('prevents duplicate household confirmations and unlocks confirmed at 5 independent households', async () => {
    await mockService.auth.loginDemo('res-ayesha');
    const issue = await mockService.issues.create({
      title: 'Damaged manhole cover near mosque',
      description: 'Exposed manhole pose safety hazard on shared lane.',
      category: 'Sewerage',
      blockId: 'B',
      reportedSeverity: 'High',
      lat: 31.485,
      lng: 74.326,
      estimatedBudgetPkr: 50000,
    });

    // Block A resident cannot confirm Block B issue
    await mockService.auth.loginDemo('res-bilal');
    await expect(mockService.issues.confirm(issue.id)).rejects.toMatchObject({ status: 403 });

    // Confirm by 5 independent Block B households (res-b2..res-b6)
    const householdUsers = ['res-b2', 'res-b3', 'res-b4', 'res-b5', 'res-b6'];
    for (let i = 0; i < householdUsers.length; i++) {
      await mockService.auth.loginDemo(householdUsers[i]);
      await mockService.issues.confirm(issue.id);
      if (i === 0) {
        // Duplicate confirmation by same household fails
        await expect(mockService.issues.confirm(issue.id)).rejects.toMatchObject({ status: 409 });
      }
      const latest = await mockService.issues.get(issue.id);
      if (i < 4) expect(latest?.status).toBe('reported');
      else expect(latest?.status).toBe('confirmed');
    }
  });

  it('supports 14-day non-critical archive rule with injectable clock and exempts safety-critical', async () => {
    setMockClock(() => '2026-12-01T10:00:00Z');
    await mockService.auth.loginDemo('res-bilal');
    const lowIssue = await mockService.issues.create({
      title: 'Faded crosswalk paint on park lane',
      description: 'Crosswalk paint is worn out and needs repainting.',
      category: 'Road',
      blockId: 'A',
      reportedSeverity: 'Low',
      lat: 31.487,
      lng: 74.316,
      estimatedBudgetPkr: 10000,
    });

    const critIssue = await mockService.issues.create({
      title: 'Collapsed road edge near drain',
      description: 'Open collapse creates immediate fall risk.',
      category: 'Road',
      blockId: 'A',
      reportedSeverity: 'Safety-Critical',
      lat: 31.4871,
      lng: 74.3161,
      estimatedBudgetPkr: 40000,
    });

    // At day 10: not eligible
    expect(isEligibleForArchive(lowIssue, '2026-12-11T10:00:00Z')).toBe(false);
    // At day 15: non-critical eligible, safety-critical NOT eligible
    setMockClock(() => '2026-12-16T10:00:00Z');
    expect(isEligibleForArchive(lowIssue, '2026-12-16T10:00:00Z')).toBe(true);
    expect(isEligibleForArchive(critIssue, '2026-12-16T10:00:00Z')).toBe(false);

    await mockService.auth.loginDemo('cap-sara');
    const archived = await mockService.issues.archiveStale(lowIssue.id);
    expect(archived.status).toBe('archived');
    await expect(mockService.issues.archiveStale(critIssue.id)).rejects.toMatchObject({ status: 409 });

    // Safety-critical can bypass 5 confirmations via documented exception (without approving funding!)
    const reviewed = await mockService.issues.recordSafetyException(critIssue.id, 'Urgent inspection');
    expect(reviewed.status).toBe('under_review');
    expect(reviewed.safetyExceptionRecorded).toBe(true);
    expect(reviewed.linkedProjectId).toBeNull();
  });

  it('enforces cross-block voting, min 2 ballots, no ties, and distinct-block dual Captain approval creating 1 project', async () => {
    // iss-2 is Block B confirmed issue, already has 1 Yes vote from res-bilal (Block A)
    // Own-block resident Ayesha (Block B) CANNOT vote
    await mockService.auth.loginDemo('res-ayesha');
    await expect(mockService.issues.castVote('iss-2', 'yes')).rejects.toMatchObject({ status: 403 });

    // Own-block Captain Tariq (Block B) CANNOT approve
    await mockService.auth.loginDemo('cap-tariq');
    await expect(mockService.issues.approveFunding('iss-2', 'Own block try')).rejects.toMatchObject({
      status: 403,
    });

    // Duplicate vote from Bilal (Block A) fails
    await mockService.auth.loginDemo('res-bilal');
    await expect(mockService.issues.castVote('iss-2', 'yes')).rejects.toMatchObject({ status: 409 });

    // Fewer than 2 ballots fails majority check
    await mockService.auth.loginDemo('cap-sara');
    await expect(mockService.issues.approveFunding('iss-2', 'Only 1 vote')).rejects.toMatchObject({
      status: 409,
    });

    // Tie vote (1 Yes, 1 No) fails
    await mockService.auth.loginDemo('res-zainab'); // Block C
    await mockService.issues.castVote('iss-2', 'no');
    const tieTally = tallyAdvisoryVotes(await mockService.issues.listVotes('iss-2'));
    expect(tieTally.isTie).toBe(true);
    expect(tieTally.passesAdvisoryMajority).toBe(false);
    await mockService.auth.loginDemo('cap-sara');
    await expect(mockService.issues.approveFunding('iss-2', 'Tied vote')).rejects.toMatchObject({
      status: 409,
    });

    // Break tie with Block D Yes vote -> 2 Yes / 1 No -> passes advisory majority
    await mockService.auth.loginDemo('res-hamza'); // Block D
    await mockService.issues.castVote('iss-2', 'yes');

    // First Captain approval (Block C)
    await mockService.auth.loginDemo('cap-sara');
    const first = await mockService.issues.approveFunding('iss-2', 'Urgent sewerage issue confirmed');
    expect(first.project).toBeNull();

    // Duplicate approval by same Captain fails
    await expect(mockService.issues.approveFunding('iss-2', 'Duplicate try')).rejects.toMatchObject({
      status: 409,
    });

    // Second distinct-block Captain approval (Block A) creates EXACTLY ONE project
    await mockService.auth.loginDemo('cap-omar');
    const second = await mockService.issues.approveFunding('iss-2', 'Confirmed budget and vote');
    expect(second.project).not.toBeNull();
    expect(second.issue.status).toBe('approved');
    expect(second.issue.linkedProjectId).toBe(second.project!.id);

    // Repeated approval cannot create duplicate projects
    await expect(mockService.issues.approveFunding('iss-2', 'Again')).rejects.toMatchObject({
      status: 409,
    });
  });
});
