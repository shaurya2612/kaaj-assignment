import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { LenderResult } from '@/lib/business-api-types';
import { renderApp } from '../../../../test/render';
import { LenderCriteriaList } from '../lender-criteria-list';

const sampleResult: LenderResult = {
  id: 'm1',
  runId: 'r1',
  lenderId: 'l1',
  lenderName: 'Stearns Bank',
  lenderSlug: 'stearns-bank',
  policyVersionId: 'v1',
  status: 'eligible',
  eligible: true,
  summary: 'Eligible for Tier 2.',
  bestConfirmed: { key: 'tier_2', name: 'Tier 2', rank: 2, rateNote: null },
  pendingBetter: null,
  fitScore: 86,
  provisional: false,
  criteria: [
    {
      program: 'tier_2',
      field: 'guarantor.fico',
      operator: 'min',
      severity: 'hard',
      outcome: 'pass',
      message: 'Guarantor credit score met: minimum is 710, and yours is 715.',
      headroom: 0.05,
      missingFields: [],
      source: { page: 1, quote: 'FICO 725 710 700' },
    },
  ],
  missingFields: [],
  alsoAsks: [{ kind: 'manual_check', message: 'Subject to lender discretion.', source: { page: 1, quote: 'lender discretion' } }],
  alsoNoted: [{ quote: '10% down on new ventures', page: 2, reason: 'No down payment field' }],
  carriedFromVersionId: null,
  error: null,
  runKind: 'submit',
  runAsOf: '2026-11-29T00:00:00Z',
  policyPublishedAt: '2026-11-29T00:00:00Z',
  updatedAfterPolicyChange: false,
  earlierResults: [],
};

describe('LenderCriteriaList', () => {
  it('toggles criteria with policy quotes and displays lender notes', () => {
    renderApp(<LenderCriteriaList result={sampleResult} />);
    fireEvent.click(screen.getByRole('button', { name: /Show criteria breakdown/i }));
    expect(screen.getByText(/Guarantor credit score met/)).toBeInTheDocument();
    expect(screen.getByText(/FICO 725 710 700/)).toBeInTheDocument();
    expect(screen.getByText('The lender will also ask for')).toBeInTheDocument();
    expect(screen.getByText(/Also noted by this lender/)).toBeInTheDocument();
  });
});
