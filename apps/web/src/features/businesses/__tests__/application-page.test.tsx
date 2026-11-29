import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { ApplicationPage } from '../application-page';

describe('ApplicationPage', () => {
  it('shows live checking progress, grouped lender results, and collapsed support details', async () => {
    stubApi({
      'GET /applications/a1': {
        id: 'a1',
        businessId: 'b1',
        businessName: 'Rivera Excavation',
        status: 'submitted',
        submittedAt: '2026-11-29T01:00:00Z',
        withdrawnAt: null,
        createdAt: '2026-11-29T00:30:00Z',
        updatedAt: '2026-11-29T01:00:00Z',
        profileAnswers: {},
        dealAnswers: { 'loan.amount': 120000, 'loan.term_months': 48, 'equipment.type': 'construction_equipment_heavy', 'equipment.year': 2021 },
        answers: {},
      },
      'GET /applications/a1/results': {
        applicationId: 'a1',
        businessId: 'b1',
        status: 'submitted',
        latestRun: {
          id: 'r1',
          applicationId: 'a1',
          kind: 'submit',
          status: 'evaluating',
          totalLenders: 5,
          completedLenders: 3,
          asOf: '2026-11-29T01:00:00Z',
          hatchetRunId: 'h1',
          error: null,
          startedAt: '2026-11-29T01:00:00Z',
          finishedAt: null,
          createdAt: '2026-11-29T01:00:00Z',
        },
        results: [
          {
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
            criteria: [],
            missingFields: [],
            alsoAsks: [],
            alsoNoted: [],
            carriedFromVersionId: null,
            error: null,
            runKind: 'submit',
            runAsOf: '2026-11-29T01:00:00Z',
            policyPublishedAt: null,
            updatedAfterPolicyChange: false,
            earlierResults: [],
          },
        ],
        nextQuestions: [],
      },
      'GET /runs/r1': {
        id: 'r1',
        applicationId: 'a1',
        kind: 'submit',
        status: 'evaluating',
        totalLenders: 5,
        completedLenders: 3,
        asOf: '2026-11-29T01:00:00Z',
        hatchetRunId: 'h1',
        error: null,
        startedAt: '2026-11-29T01:00:00Z',
        finishedAt: null,
        createdAt: '2026-11-29T01:00:00Z',
      },
      'GET /taxonomy': {
        industries: [],
        equipmentTypes: [{ code: 'construction_equipment_heavy', label: 'Heavy Construction', parentCode: null, description: null }],
      },
    });

    renderApp(<ApplicationPage />, { path: '/businesses/:id/applications/:appId', route: '/businesses/b1/applications/a1' });
    expect(await screen.findByText('Checking 5 lenders… 3 done')).toBeInTheDocument();
    expect(screen.getByText('Stearns Bank')).toBeInTheDocument();
    expect(screen.getByText('Details for support')).toBeInTheDocument();
  });
});
