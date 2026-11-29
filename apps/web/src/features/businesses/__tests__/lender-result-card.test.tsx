import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { LenderResult } from '@/lib/business-api-types';
import { renderApp } from '../../../../test/render';
import { LenderResultCard } from '../lender-result-card';

const pendingResult: LenderResult = {
  id: 'm2',
  runId: 'r1',
  lenderId: 'l2',
  lenderName: 'Apex Commercial',
  lenderSlug: 'apex-commercial-capital',
  policyVersionId: 'v2',
  status: 'needs_info',
  eligible: false,
  summary: 'We need 1 more answer (Standard A pending).',
  bestConfirmed: null,
  pendingBetter: { key: 'standard_a', name: 'Standard A', rank: 1, rateNote: null, missingFields: ['credit.paynet'] },
  fitScore: 72,
  provisional: true,
  criteria: [],
  missingFields: ['credit.paynet'],
  alsoAsks: [],
  alsoNoted: [],
  carriedFromVersionId: null,
  error: null,
  runKind: 'submit',
  runAsOf: '2026-11-29T00:00:00Z',
  policyPublishedAt: null,
  updatedAfterPolicyChange: false,
  earlierResults: [],
};

describe('LenderResultCard', () => {
  it('renders status badge, provisional fit score meter, and summary', () => {
    renderApp(<LenderResultCard result={pendingResult} />);
    expect(screen.getByText('Apex Commercial')).toBeInTheDocument();
    expect(screen.getByText('Needs more information')).toBeInTheDocument();
    expect(screen.getByText('Provisional')).toBeInTheDocument();
    expect(screen.getByText('72 / 100')).toBeInTheDocument();
  });

  it('shows a failed check’s message once, without a fit score', () => {
    const failed = { ...pendingResult, status: 'error' as const, summary: 'We couldn’t check this lender right now. Try again.', provisional: false };
    renderApp(<LenderResultCard result={failed} />);
    expect(screen.getAllByText('We couldn’t check this lender right now. Try again.')).toHaveLength(1);
    expect(screen.queryByText(/\/ 100/)).not.toBeInTheDocument();
  });
});
