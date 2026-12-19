import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../app/providers';
import { AppRouter } from '../app/router';
import { mockService } from '../services/mock';

beforeEach(async () => {
  localStorage.clear();
  await mockService.demo.resetAll();
});

function renderAt(route: string) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AppProviders>
        <AppRouter />
      </AppProviders>
    </MemoryRouter>,
  );
}

describe('UI Routing, Access Control & Public Views', () => {
  it('renders public landing page with Mohalla Fund tagline and pillars', async () => {
    renderAt('/');
    expect(
      await screen.findByRole('heading', { name: /Build Better Neighbourhoods/i }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Open Register' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Open Wallet' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Open Work Diary' })).toBeInTheDocument();
  });

  it('redirects unauthenticated users from protected dashboard to login', async () => {
    renderAt('/app');
    expect(await screen.findByText(/Demo Account Selector/i, {}, { timeout: 5000 })).toBeInTheDocument();
  });

  it('blocks residents from Captain review routes with Access Denied', async () => {
    await mockService.auth.loginDemo('res-ayesha');
    renderAt('/committee/review');
    expect(await screen.findByText(/Access denied/i, {}, { timeout: 5000 })).toBeInTheDocument();
  });

  it('allows public visitors to inspect the Transparency Portal without signing in', async () => {
    await mockService.auth.logout();
    renderAt('/transparency');
    expect(
      await screen.findByText(/Model Town Open Transparency Portal/i, {}, { timeout: 5000 }),
    ).toBeInTheDocument();
  });
});
