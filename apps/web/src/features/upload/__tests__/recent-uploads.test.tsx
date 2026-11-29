import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { RecentUploads } from '../recent-uploads';

describe('RecentUploads', () => {
  it('lists uploads by lender with their status, linking to each', async () => {
    stubApi({
      'GET /documents': [
        { id: 'd1', filename: 'guide.pdf', lenderName: 'Harbor Point Leasing', pageCount: 2, status: 'pending_review', lastRunAt: new Date().toISOString() },
        { id: 'd2', filename: 'rates.pdf', lenderName: null, pageCount: 1, status: 'failed', lastRunAt: new Date().toISOString() },
      ],
    });
    renderApp(<RecentUploads />);
    expect(await screen.findByRole('link', { name: /Harbor Point Leasing/ })).toHaveAttribute('href', '/lenders/uploads/d1');
    expect(screen.getByRole('link', { name: /rates.pdf/ })).toHaveTextContent('Didn’t finish');
  });

  it('invites a first upload when there are none', async () => {
    stubApi({ 'GET /documents': [] });
    renderApp(<RecentUploads />);
    expect(await screen.findByText(/Nothing uploaded yet/)).toBeInTheDocument();
  });
});
