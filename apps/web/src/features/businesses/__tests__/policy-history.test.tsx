import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { LenderResult } from '@/lib/business-api-types';
import { EarlierResults, PolicyUpdateNote } from '../policy-history';

const result = (extra: Partial<LenderResult>) =>
  ({ lenderName: 'Apex Commercial Capital', updatedAfterPolicyChange: false, policyPublishedAt: null, earlierResults: [], ...extra }) as LenderResult;

describe('PolicyUpdateNote', () => {
  it('says when a lender policy change altered the result, and nothing otherwise', () => {
    const { rerender, container } = render(<PolicyUpdateNote result={result({})} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<PolicyUpdateNote result={result({ updatedAfterPolicyChange: true, policyPublishedAt: '2026-12-02T10:00:00Z' })} />);
    expect(screen.getByText('Updated after Apex Commercial Capital changed its policy on Dec 2, 2026.')).toBeInTheDocument();
  });
});

describe('EarlierResults', () => {
  it('lists earlier results in plain words, leaving out the score of a failed check', () => {
    render(
      <EarlierResults
        result={result({
          earlierResults: [
            { runId: 'r0', runKind: 'submit', runAsOf: '2026-11-28T10:00:00Z', policyVersionId: 'v0', policyPublishedAt: null, status: 'ineligible', eligible: false, summary: 'Credit score not met.', bestConfirmed: null, pendingBetter: null, fitScore: 0, provisional: false, createdAt: '' },
            { runId: 'r1', runKind: 'submit', runAsOf: '2026-11-27T10:00:00Z', policyVersionId: 'v0', policyPublishedAt: null, status: 'error', eligible: false, summary: 'Could not check.', bestConfirmed: null, pendingBetter: null, fitScore: 0, provisional: false, createdAt: '' },
          ],
        })}
      />,
    );
    expect(screen.getByText('Earlier results (2)')).toBeInTheDocument();
    expect(screen.getByText('Not eligible')).toBeInTheDocument();
    expect(screen.getAllByText('0 / 100')).toHaveLength(1);
  });
});
