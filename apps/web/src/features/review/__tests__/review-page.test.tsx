import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { diffApi } from '../../../../test/diff';
import { LENDERS } from '../../../../test/lenders';
import { reviewApi, VERSION } from '../../../../test/version';
import { ReviewPage } from '../review-page';

const open = () => renderApp(<ReviewPage />, { path: '/lenders/versions/:id', route: '/lenders/versions/v1' });

describe('ReviewPage', () => {
  it('opens on the sentences needing a decision, beside the policy', async () => {
    stubApi(reviewApi());
    open();
    expect(await screen.findByRole('heading', { name: 'Cedar Medical Finance' })).toBeInTheDocument();
    expect(screen.getByText('Version 2')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Sentences without a rule/, selected: true })).toHaveTextContent('2');
    expect(screen.getByTitle('Lender policy document')).toHaveAttribute('src', expect.stringContaining('/api/documents/d1/file#page=1'));
    expect(screen.getByText('Decide on 2 sentences first')).toBeInTheDocument();
  });

  it('shows the requirements and your decisions, and moves the policy to a quoted page', async () => {
    stubApi(reviewApi());
    open();
    await userEvent.click(await screen.findByRole('tab', { name: /Policy rules/ }));
    expect(screen.getByText('Loan amount at most $750,000')).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Show page 2 of the policy' })[0]!);
    expect(screen.getByTitle('Lender policy document')).toHaveAttribute('src', expect.stringContaining('#page=2'));
    await userEvent.click(screen.getByRole('tab', { name: /Your decisions 2/ }));
    expect(screen.getByRole('heading', { name: 'Policy rules you approved 1' })).toBeInTheDocument();
  });

  it('leads a draft to Review and publish, which shows what needs a look and its changes, and links back', async () => {
    stubApi({ ...reviewApi(), ...diffApi() });
    open();
    expect(await screen.findByRole('link', { name: 'All versions of Cedar Medical Finance' })).toHaveAttribute('href', '/lenders/l1');
    expect(screen.getByRole('link', { name: 'Upload PDF' })).toHaveAttribute('href', '/lenders/upload?lender=l1');
    expect(screen.getByRole('link', { name: 'Review and publish' })).toHaveAttribute('href', '/lenders/versions/v1/publish');
    cleanup();
    renderApp(<ReviewPage publishing />, { path: '/lenders/versions/:id/publish', route: '/lenders/versions/v1/publish' });
    expect(await screen.findByRole('heading', { name: 'Review and publish Cedar Medical Finance' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to reviewing draft 2' })).toHaveAttribute('href', '/lenders/versions/v1');
    expect(await screen.findByText('5 changes')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish version 2' })).toBeDisabled();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  });

  it('sends Review and publish of a published version back to its review page', async () => {
    stubApi({ ...reviewApi({ ...VERSION, status: 'published', unmapped: [] }), 'GET /lenders': [{ ...LENDERS[1]!, id: 'l1' }] });
    renderApp(<ReviewPage publishing />, { path: '/lenders/versions/:id/publish', route: '/lenders/versions/v1/publish' });
    // The publish route leaves for the version's review page (another route here).
    expect(await screen.findByText('other page')).toBeInTheDocument();
  });

  it('opens a tab asked for in the address', async () => {
    stubApi(reviewApi());
    renderApp(<ReviewPage />, { path: '/lenders/versions/:id', route: '/lenders/versions/v1?tab=mine' });
    expect(await screen.findByRole('tab', { name: /Your decisions/, selected: true })).toBeInTheDocument();
  });

  it('opens a published version read-only, on its requirements, with the way into a new draft', async () => {
    stubApi({ ...reviewApi({ ...VERSION, status: 'published', unmapped: [] }), 'GET /lenders': [{ ...LENDERS[1]!, id: 'l1' }] });
    open();
    expect(await screen.findByText('Published')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Policy rules/, selected: true })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Review and publish' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Upload PDF' })).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Continue draft 3' })).toBeInTheDocument();
  });

  it('says so in words when the draft can’t be loaded', async () => {
    stubApi({ ...reviewApi(), 'GET /versions/v1': undefined });
    open();
    expect(await screen.findByText('This item no longer exists. It may have been removed.')).toBeInTheDocument();
  });
});
