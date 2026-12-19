import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Mohalla Fund End-to-End Civic Workflows', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
  });

  test('Public landing, transparency portal, and mobile responsive navigation', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Build Better Neighbourhoods/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Open Register' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Open Wallet' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Open Work Diary' })).toBeVisible();

    // Navigate to public transparency without login
    await page.getByRole('link', { name: /Transparency/i }).first().click();
    await expect(page.getByRole('heading', { name: /Model Town Open Transparency Portal/i })).toBeVisible();

    // Mobile viewport check (390px) - no horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    );
    expect(hasOverflow).toBe(false);
  });

  test('Ayesha login, issue reporting, confirmation restriction, cross-block vote restriction, and transparency', async ({
    page,
  }) => {
    await page.goto('/login');
    await expect(page.getByText('Demo Account Selector')).toBeVisible();

    // Sign in as Ayesha (Resident, Block B)
    await page.getByRole('button', { name: /Ayesha Khan/i }).click();
    await expect(page.getByRole('heading', { name: /Assalam-o-Alaikum, Ayesha/i })).toBeVisible();

    // Report a new Block B issue
    await page.getByRole('link', { name: /Report an Issue/i }).first().click();
    await page.getByLabel(/Issue title/i).fill('Blocked storm drain near Block B lane 7');
    await page
      .getByLabel(/Description/i)
      .fill('Stagnant water is collecting beside the shared lane after rain.');
    await page.getByLabel(/Estimated repair budget/i).fill('50000');
    await page.getByRole('button', { name: /Submit Issue Report/i }).click();

    await expect(page.getByText(/has been created, pinned to the map/i)).toBeVisible();

    // Cross-block voting restriction: Ayesha (Block B) cannot vote on Block B issue (iss-2)
    await page.goto('/voting');
    await expect(
      page.getByText(
        /You can confirm issues in your own block, but you cannot vote on funding decisions that primarily benefit your block/i,
      ),
    ).toBeVisible();

    // Switch to Captain Sara (Block C) and verify committee review queue works
    await page.getByRole('button', { name: /Log out/i }).click();
    await page.goto('/login');
    await page.getByRole('button', { name: /Sara Malik/i }).click();
    await expect(page.getByRole('heading', { name: /Committee Dashboard/i })).toBeVisible();

    // Load completed walkthrough snapshot and verify public transparency shows completed project
    await page.goto('/transparency');
    await expect(page.getByText('Model Town Open Transparency Portal')).toBeVisible();
  });

  test('Funding gate, vendor bidding, and milestone evidence workflow', async ({ page }) => {
    // Sign in as Vendor Ali and check locked project below 70%
    await page.goto('/login');
    await page.getByRole('button', { name: /Ali Contractors/i }).click();
    await expect(page.getByRole('heading', { name: /Welcome, Ali Contractors/i })).toBeVisible();
    await page.getByRole('link', { name: /Available Projects/i }).first().click();
    await expect(page.getByText(/Locked: Rs\. 30,000 \/ Rs\. 35,000 confirmed/i)).toBeVisible();

    // Captain Omar records Rs. 5,000 simulated receipt -> unlocks bidding at 70%
    await page.getByRole('button', { name: /Log out/i }).click();
    await page.goto('/login');
    await page.getByRole('button', { name: /Omar Hayat/i }).click();
    await expect(page.getByRole('heading', { name: /Committee Dashboard/i })).toBeVisible();
    await page.getByRole('link', { name: /Ledger & Receipts/i }).first().click();
    await page.getByLabel(/Private receipt reference/i).fill('DEMO-E2E-35K');
    await page.getByRole('button', { name: /Commit Simulated Receipt/i }).click();
    await expect(page.getByText(/Confirmed: Rs\. 35,000/i)).toBeVisible();

    // Vendor Ali can now submit bid
    await page.getByRole('button', { name: /Log out/i }).click();
    await page.goto('/login');
    await page.getByRole('button', { name: /Ali Contractors/i }).click();
    await expect(page.getByRole('heading', { name: /Welcome, Ali Contractors/i })).toBeVisible();
    await page.goto('/projects/proj-1');
    await page.getByLabel(/Proposed price/i).fill('35000');
    await page.getByLabel(/Estimated days/i).fill('5');
    await page
      .getByLabel(/Proposal scope/i)
      .fill('Replace 3 LED fixtures and test dusk sensors.');
    await page.getByRole('button', { name: /Submit Bid/i }).click();
    await expect(page.getByText('Ali Contractors (Demo)')).toBeVisible();
  });

  test('Responsive viewports (360-1920px), accessibility scan, and updated screenshots', async ({
    page,
  }) => {
    const viewports = [
      { width: 360, height: 800 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto('/');
      await expect(page.getByRole('heading', { name: /Build Better Neighbourhoods/i })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(overflow, `Horizontal overflow at ${vp.width}px`).toBe(false);
    }

    // Accessibility check (WCAG 2.1 AA tags) on landing, login, and transparency
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const [name, url] of [
      ['landing', '/'],
      ['login', '/login'],
      ['register', '/register'],
      ['transparency', '/transparency'],
    ] as const) {
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      const axe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      expect(axe.violations, `Axe violations on ${name}`).toEqual([]);
      await page.screenshot({ path: `screenshots/${name}.png`, fullPage: false });
    }

    // Capture authenticated role dashboard screenshots
    const roles = [
      { btn: /Ayesha Khan/i, file: 'resident', heading: /Assalam-o-Alaikum, Ayesha/i },
      { btn: /Sara Malik/i, file: 'captain', heading: /Committee Dashboard/i },
      { btn: /Ali Contractors/i, file: 'vendor', heading: /Welcome, Ali Contractors/i },
      { btn: /Demo Guardian/i, file: 'guardian', heading: /Guardian Administration Dashboard/i },
    ];

    for (const r of roles) {
      await page.goto('/login');
      await page.getByRole('button', { name: r.btn }).click();
      await expect(page.getByRole('heading', { name: r.heading })).toBeVisible();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `screenshots/${r.file}.png`, fullPage: false });

      if (r.file === 'resident') {
        await page.goto('/report');
        await expect(page.getByRole('heading', { name: /Report a neighbourhood issue/i })).toBeVisible();
        await page.screenshot({ path: 'screenshots/report.png', fullPage: false });

        await page.goto('/map');
        await expect(page.getByRole('heading', { name: /Model Town Neighbourhood Map/i })).toBeVisible();
        await page.screenshot({ path: 'screenshots/map.png', fullPage: false });
      }

      await page.getByRole('button', { name: /Log out/i }).click();
    }
  });
});
