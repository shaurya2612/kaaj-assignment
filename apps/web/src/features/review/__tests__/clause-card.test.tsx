import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { renderApp, stubApi } from '../../../../test/render';
import { clause, VERSION } from '../../../../test/version';
import { ClauseCard } from '../clause-card';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const card = (c = clause({})) => renderApp(<ClauseCard clause={c} programs={VERSION.programs} catalog={catalog} versionId="v1" documentId="d1" readOnly={false} />);
const posted = (calls: { url: string; init?: RequestInit }[]) => calls.filter((c) => c.init?.method === 'POST').map((c) => [c.url, JSON.parse(String(c.init!.body))]);

describe('ClauseCard', () => {
  it('explains the sentence in words and hands it to an underwriter', async () => {
    const calls = stubApi({ 'POST /unmapped/c1/resolve': { resolvedRuleId: 'r9' } });
    card();
    expect(screen.getByText('“Has judgments” only records whether one exists.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Underwriter checks it' }));
    expect(posted(calls)).toEqual([['/api/unmapped/c1/resolve', { resolution: 'manual_check' }]]);
  });

  it('checks and saves a new question first, then the requirement that replaces the sentence', async () => {
    const ok = { verdict: 'ok', reason: '', duplicateOf: null, suggestion: null };
    const calls = stubApi({ 'POST /unmapped/c1/new-field': { field: { key: 'business.largest_judgment' }, review: ok }, 'POST /unmapped/c1/resolve': { resolvedRuleId: 'r9' } });
    card();
    await userEvent.click(screen.getByRole('button', { name: 'Add a policy rule' }));
    await userEvent.type(screen.getByLabelText('Short name'), 'Largest judgment');
    await userEvent.type(screen.getByLabelText('Question to ask the applicant'), 'Largest judgment?');
    await userEvent.click(screen.getByRole('radio', { name: 'is at most' }));
    await userEvent.type(screen.getByLabelText('Number'), '25000');
    await userEvent.click(screen.getByRole('button', { name: 'Add policy rule' }));
    await screen.findByRole('button', { name: 'Add a policy rule' });
    const [field, resolve] = posted(calls);
    expect(field).toEqual(['/api/unmapped/c1/new-field', { field: expect.objectContaining({ key: 'business.largest_judgment', createdFromDocumentId: 'd1' }), useAnyway: false }]);
    expect(resolve).toEqual([
      '/api/unmapped/c1/resolve',
      { resolution: 'new_field', rule: { operator: 'max', field: 'business.largest_judgment', value: 25000, severity: 'hard', program: null, source: clause({}).source } },
    ]);
  });

  it('keeps the dialog open with the reason when the question is refused, and can add a repeat anyway', async () => {
    const dup = { verdict: 'duplicate', reason: 'Same.', duplicateOf: { key: 'guarantor.has_judgments', label: 'Has judgments', question: 'Any judgments?' }, suggestion: null };
    const calls = stubApi({
      'POST /unmapped/c1/new-field': (init?: RequestInit) => (JSON.parse(String(init!.body)).useAnyway ? { field: { key: 'business.x' }, review: dup } : { field: null, review: dup }),
      'POST /unmapped/c1/resolve': { resolvedRuleId: 'r9' },
    });
    card();
    await userEvent.click(screen.getByRole('button', { name: 'Add a policy rule' }));
    await userEvent.type(screen.getByLabelText('Short name'), 'Open judgments');
    await userEvent.type(screen.getByLabelText('Question to ask the applicant'), 'Any open judgments?');
    await userEvent.click(screen.getByRole('radio', { name: 'is at most' }));
    await userEvent.type(screen.getByLabelText('Number'), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Add policy rule' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This looks like a question we already ask');
    expect(posted(calls).map(([url]) => url)).toEqual(['/api/unmapped/c1/new-field']);
    await userEvent.click(screen.getByRole('button', { name: 'Add mine anyway' }));
    await screen.findByRole('button', { name: 'Add a policy rule' });
    expect(posted(calls).map(([url, body]) => [url, body.useAnyway])).toEqual([
      ['/api/unmapped/c1/new-field', false],
      ['/api/unmapped/c1/new-field', true],
      ['/api/unmapped/c1/resolve', undefined],
    ]);
  });

  it('only lets a fair-lending sentence be set aside, unless the reviewer overrides', async () => {
    const calls = stubApi({ 'POST /unmapped/c2/resolve': {} });
    card(clause({ id: 'c2', fairLendingConcern: 'Excludes people on public assistance.' }));
    expect(screen.getByText('Possible fair-lending concern.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Underwriter checks it' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Not needed' }));
    await userEvent.type(screen.getByLabelText('Why doesn’t this need checking?'), 'Fair lending.');
    await userEvent.click(screen.getByRole('button', { name: 'Mark as not needed' }));
    expect(posted(calls)).toEqual([['/api/unmapped/c2/resolve', { resolution: 'dismissed', note: 'Fair lending.' }]]);
    await userEvent.click(screen.getByRole('button', { name: 'This isn’t a fair-lending issue' }));
    expect(screen.getByRole('button', { name: 'Underwriter checks it' })).toBeInTheDocument();
  });
});
