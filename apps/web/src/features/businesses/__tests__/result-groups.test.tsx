import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { LenderResult } from '@/lib/business-api-types';
import { renderApp } from '../../../../test/render';
import { ResultGroups } from '../result-groups';

const makeResult = (overrides: Partial<LenderResult> & Pick<LenderResult, 'lenderId' | 'lenderName' | 'status'>): LenderResult => ({
  id: overrides.lenderId,
  runId: 'r1',
  lenderSlug: overrides.lenderId,
  policyVersionId: 'v1',
  eligible: overrides.status === 'eligible',
  summary: overrides.status === 'eligible' ? 'Eligible.' : 'Not eligible.',
  bestConfirmed: null,
  pendingBetter: null,
  fitScore: overrides.status === 'eligible' ? 85 : 0,
  provisional: false,
  criteria: [],
  missingFields: [],
  alsoAsks: [],
  alsoNoted: [],
  carriedFromVersionId: null,
  error: null,
  runKind: 'submit',
  runAsOf: '2026-11-29T00:00:00Z',
  policyPublishedAt: null,
  updatedAfterPolicyChange: false,
  earlierResults: [],
  ...overrides,
});

describe('ResultGroups', () => {
  it('groups lender cards into Eligible and Not eligible sections', () => {
    renderApp(
      <ResultGroups
        results={[
          makeResult({ lenderId: 'l1', lenderName: 'Stearns Bank', status: 'eligible' }),
          makeResult({ lenderId: 'l2', lenderName: 'Advantage+', status: 'ineligible' }),
        ]}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Eligible (1)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Not eligible (1)' })).toBeInTheDocument();
  });
});
