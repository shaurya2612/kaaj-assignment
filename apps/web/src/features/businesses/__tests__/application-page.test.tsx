import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { ApplicationPage } from '../application-page';

const ROUTE = { path: '/businesses/:id/applications/:appId', route: '/businesses/b1/applications/a1' };

const application = {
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
};

const run = (status: string, extra: Record<string, unknown> = {}) => ({
  id: 'r2',
  applicationId: 'a1',
  kind: 'submit',
  status,
  totalLenders: 5,
  completedLenders: 3,
  asOf: '2026-11-29T01:00:00Z',
  hatchetRunId: 'h1',
  error: null,
  startedAt: '2026-11-29T01:00:00Z',
  finishedAt: null,
  createdAt: '2026-11-29T01:00:00Z',
  ...extra,
});

const stearns = (extra: Record<string, unknown> = {}) => ({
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
  ...extra,
});

function stub(results: Record<string, unknown>, runRow = run('completed')) {
  return stubApi({
    'GET /applications/a1': application,
    'GET /applications/a1/results': {
      applicationId: 'a1',
      businessId: 'b1',
      status: 'submitted',
      latestRun: runRow,
      checking: null,
      answersChangedSinceCheck: [],
      results: [],
      nextQuestions: [],
      ...results,
    },
    'GET /runs/r2': runRow,
    'POST /applications/a1/submit': { runId: 'r3', hatchetRunId: 'h3' },
    'GET /form-fields': [{ key: 'guarantor.fico', label: 'Guarantor credit score', question: 'What is the credit score?', inputType: 'number' }],
    'GET /taxonomy': {
      industries: [],
      equipmentTypes: [{ code: 'construction_equipment_heavy', label: 'Heavy Construction', parentCode: null, description: null }],
    },
  });
}

describe('ApplicationPage', () => {
  it('keeps the last finished results on screen while a new check runs, and says so', async () => {
    stub({ latestRun: run('evaluating'), checking: { runId: 'r2', status: 'evaluating', completedLenders: 3, totalLenders: 5 }, results: [stearns()] }, run('evaluating'));
    renderApp(<ApplicationPage />, ROUTE);
    expect(await screen.findByText('Checking 5 lenders… 3 done')).toBeInTheDocument();
    expect(screen.getByText(/results below are from the last finished check/)).toBeInTheDocument();
    expect(screen.getByText('Stearns Bank')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Check lenders again/ })).not.toBeInTheDocument();
    expect(screen.getByText('Details for support')).toBeInTheDocument();
  });

  it('says results arrive when every lender is checked on a first check', async () => {
    stub({ latestRun: run('queued', { completedLenders: 0 }), checking: { runId: 'r2', status: 'queued', completedLenders: 0, totalLenders: 5 } }, run('queued', { completedLenders: 0 }));
    renderApp(<ApplicationPage />, ROUTE);
    expect(await screen.findByText('Results appear here when every lender has been checked.')).toBeInTheDocument();
    expect(screen.queryByText(/No lender results yet/)).not.toBeInTheDocument();
  });

  it('names the answers that changed since the check and starts a new check', async () => {
    const calls = stub({ results: [stearns()], answersChangedSinceCheck: ['guarantor.fico', 'equipment.mileage'] });
    renderApp(<ApplicationPage />, ROUTE);
    expect(await screen.findByText('Answers changed since the last check')).toBeInTheDocument();
    expect(await screen.findByText(/Guarantor credit score and one other answer changed/)).toBeInTheDocument();
    expect(screen.queryByText(/equipment\.mileage/)).not.toBeInTheDocument();

    // The notice carries the only Check lenders again button; the header doesn't repeat it.
    await userEvent.click(screen.getByRole('button', { name: /Check lenders again/ }));
    await waitFor(() => expect(calls.some((c) => c.init?.method === 'POST' && c.url.endsWith('/applications/a1/submit'))).toBe(true));
  });

  it('notes a result changed by a lender policy update, with the earlier result', async () => {
    stub({
      results: [
        stearns({
          runKind: 'recheck',
          updatedAfterPolicyChange: true,
          policyPublishedAt: '2026-12-02T10:00:00Z',
          earlierResults: [{ runId: 'r0', runKind: 'submit', runAsOf: '2026-11-28T10:00:00Z', policyVersionId: 'v0', policyPublishedAt: null, status: 'needs_info', eligible: false, summary: 'We need 1 more answer.', bestConfirmed: null, pendingBetter: null, fitScore: 40, provisional: true, createdAt: '2026-11-28T10:00:00Z' }],
        }),
      ],
    });
    renderApp(<ApplicationPage />, ROUTE);
    expect(await screen.findByText(/Updated after Stearns Bank changed its policy on Dec 2, 2026/)).toBeInTheDocument();
    expect(screen.getByText('Earlier results (1)')).toBeInTheDocument();
    expect(screen.getByText('We need 1 more answer.')).toBeInTheDocument();
  });

  it('explains a failed check without an empty results box that contradicts it', async () => {
    const failed = run('failed', { error: 'Equipment year is missing. Add it and check again.' });
    stub({ latestRun: failed }, failed);
    renderApp(<ApplicationPage />, ROUTE);
    expect(await screen.findByText('Equipment year is missing. Add it and check again.')).toBeInTheDocument();
    expect(screen.queryByText(/No lender results yet/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Check lenders again/ })).toBeInTheDocument();
  });

  it('offers a lender its own questions and Withdraw on a submitted request, but not while a check runs', async () => {
    const apex = stearns({ lenderId: 'l2', lenderName: 'Apex Commercial Capital', status: 'needs_info', eligible: false, bestConfirmed: null, pendingBetter: { key: 'a', name: 'Standard A', rank: 2, rateNote: null, missingFields: ['credit.paynet'] }, missingFields: ['credit.paynet'] });
    stub({ results: [stearns(), apex] });
    const { unmount } = renderApp(<ApplicationPage />, ROUTE);
    expect(await screen.findByRole('button', { name: 'Answer 1 question to confirm' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Withdraw' })).toBeInTheDocument();
    unmount();

    stub({ latestRun: run('evaluating'), checking: { runId: 'r2', status: 'evaluating', completedLenders: 3, totalLenders: 5 }, results: [apex] }, run('evaluating'));
    renderApp(<ApplicationPage />, ROUTE);
    expect(await screen.findByText('Checking 5 lenders… 3 done')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Answer 1 question to confirm' })).not.toBeInTheDocument();
  });

  it('links to the pages where missing answers go when a check stopped on them, without listing them', async () => {
    const failed = run('failed', { error: '2 answers are missing: Recent equipment contracts and Sale-leaseback or cash-out. Answer them, then check lenders again.' });
    stubApi({
      'GET /applications/a1': application,
      'GET /applications/a1/results': { applicationId: 'a1', businessId: 'b1', status: 'submitted', latestRun: failed, checking: null, answersChangedSinceCheck: [], results: [], nextQuestions: [] },
      'GET /runs/r2': failed,
      'GET /form-fields': [
        { key: 'credit.recent_contract_count', label: 'Recent equipment contracts', question: 'How many?', inputType: 'number', tier: 'core', scope: 'profile', askWhen: null, validation: null },
        { key: 'loan.is_sale_leaseback', label: 'Sale-leaseback or cash-out', question: 'Sale-leaseback?', inputType: 'boolean', tier: 'core', scope: 'deal', askWhen: null, validation: null },
      ],
      'GET /taxonomy': { industries: [], equipmentTypes: [] },
    });
    renderApp(<ApplicationPage />, ROUTE);
    expect(await screen.findByText('Lenders weren’t checked: 2 answers are missing')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add business details (1)' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add loan details (1)' })).toBeInTheDocument();
    // The raw error stays only under the collapsed "Details for support".
    const notice = screen.getByText('Lenders weren’t checked: 2 answers are missing').closest('[role="alert"]') as HTMLElement;
    expect(within(notice).queryByText(/Recent equipment contracts/)).not.toBeInTheDocument();
  });
});
