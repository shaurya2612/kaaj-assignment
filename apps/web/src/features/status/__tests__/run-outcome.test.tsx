import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { DraftSummary, FailurePanel } from '../run-outcome';

describe('DraftSummary', () => {
  it('counts policy rules, ones flagged by checks, and sentences without a rule', async () => {
    stubApi({
      'GET /versions/v1': {
        id: 'v1',
        versionNo: 2,
        status: 'draft',
        programs: [{}, {}],
        rules: [{ flags: [] }, { flags: [{}] }, { flags: [] }],
        unmapped: [{ category: 'unmapped', resolution: null }, { category: 'unmapped', resolution: 'dismissed' }, { category: 'uncovered', resolution: null }],
      },
    });
    renderApp(<DraftSummary versionId="v1" />);
    expect(await screen.findByText('Draft 2 is ready, with 2 programs.')).toBeInTheDocument();
    const value = (term: string) => screen.getByText(term).nextElementSibling;
    expect(value('policy rules found')).toHaveTextContent('3');
    expect(value('flagged by checks')).toHaveTextContent('1');
    expect(value('sentence without a rule')).toHaveTextContent('1');
    expect(screen.getByRole('link', { name: 'Review the draft' })).toHaveAttribute('href', '/lenders/versions/v1');
  });

  it('says when the version has already been published', async () => {
    stubApi({ 'GET /versions/v1': { id: 'v1', versionNo: 2, status: 'published', programs: [], rules: [], unmapped: [] } });
    renderApp(<DraftSummary versionId="v1" />);
    expect(await screen.findByText('Version 2 is published.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the policy' })).toBeInTheDocument();
  });
});

describe('FailurePanel', () => {
  const run = { id: 'r', status: 'failed' as const, error: 'llm-extract: 429 rate limit', createdAt: '', startedAt: '', finishedAt: '', draftVersionId: null };

  it('explains the failure in plain words, keeps details for support, and retries', async () => {
    const calls = stubApi({ 'POST /documents/d1/retry': { documentId: 'd1' } });
    renderApp(<FailurePanel run={run} documentId="d1" />);
    expect(screen.getByRole('alert')).toHaveTextContent('The reading service was busy');
    expect(screen.getByText('llm-extract: 429 rate limit')).not.toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(calls.map((c) => c.url)).toContain('/api/documents/d1/retry');
  });
});
