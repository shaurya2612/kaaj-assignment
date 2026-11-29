import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { DocumentPage } from '../document-page';

const now = new Date().toISOString();
const doc = (status: string, extra = {}) => ({
  id: 'd1',
  filename: 'guide.pdf',
  lenderName: 'Harbor Point Leasing',
  pageCount: 2,
  uploadedAt: now,
  runs: [{ id: 'r1', status, error: null, createdAt: now, startedAt: now, finishedAt: null, draftVersionId: null, ...extra }],
});

describe('DocumentPage', () => {
  it('shows the lender, the file and where reading is up to', async () => {
    stubApi({ 'GET /documents/d1': doc('extracting') });
    renderApp(<DocumentPage />, { path: '/lenders/uploads/:id', route: '/lenders/uploads/d1' });
    expect(await screen.findByRole('heading', { name: 'Harbor Point Leasing' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All uploads' })).toHaveAttribute('href', '/lenders/upload');
    expect(screen.getByText(/guide.pdf, 2 pages, uploaded just now/)).toBeInTheDocument();
    expect(screen.getByText(/Running for/)).toBeInTheDocument();
    expect(screen.getByText(/usually takes about a minute/)).toBeInTheDocument();
  });

  it('shows the draft once it is ready', async () => {
    stubApi({
      'GET /documents/d1': doc('pending_review', { finishedAt: now, draftVersionId: 'v1' }),
      'GET /versions/v1': { id: 'v1', versionNo: 1, status: 'draft', programs: [], rules: [], unmapped: [] },
    });
    renderApp(<DocumentPage />, { path: '/lenders/uploads/:id', route: '/lenders/uploads/d1' });
    expect(await screen.findByText('Draft 1 is ready.')).toBeInTheDocument();
    expect(screen.getByText(/Took/)).toBeInTheDocument();
  });

  it('says plainly when the document is gone', async () => {
    stubApi({});
    renderApp(<DocumentPage />, { path: '/lenders/uploads/:id', route: '/lenders/uploads/d1' });
    expect(await screen.findByText(/no longer exists/)).toBeInTheDocument();
  });
});
