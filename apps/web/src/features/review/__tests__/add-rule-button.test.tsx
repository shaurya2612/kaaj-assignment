import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { renderApp, stubApi } from '../../../../test/render';
import { VERSION } from '../../../../test/version';
import { AddRuleButton } from '../add-rule-button';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const posted = (calls: { url: string; init?: RequestInit }[]) => calls.filter((c) => c.init?.method === 'POST').map((c) => [c.url, JSON.parse(String(c.init!.body))]);

describe('AddRuleButton', () => {
  it('adds a rule without a PDF sentence, saying where it comes from (D-059)', async () => {
    const calls = stubApi({ 'POST /versions/v1/rules': { id: 'r9' } });
    renderApp(<AddRuleButton versionId="v1" documentId="d1" programs={VERSION.programs} catalog={catalog} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add a policy rule' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('not from a sentence in the policy PDF');
    await userEvent.click(screen.getByLabelText('Which question does it check?'));
    await userEvent.click(screen.getByRole('option', { name: 'Guarantor credit score' }));
    await userEvent.click(screen.getByRole('radio', { name: 'is at least' }));
    await userEvent.type(screen.getByLabelText('Number'), '700');
    expect(screen.getByText('Say where this rule comes from.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Where does this rule come from?'), 'Lender email, 3 Dec');
    await userEvent.click(screen.getByRole('button', { name: 'Add policy rule' }));
    await screen.findByRole('button', { name: 'Add a policy rule' });
    expect(posted(calls)).toEqual([
      ['/api/versions/v1/rules', { operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard', program: null, source: null, reviewerSource: 'Lender email, 3 Dec' }],
    ]);
  });

  it('checks a new question against the note on where the rule comes from', async () => {
    const ok = { verdict: 'ok', reason: '', duplicateOf: null, suggestion: null };
    const calls = stubApi({ 'POST /versions/v1/new-field': { field: { key: 'business.owns_premises' }, review: ok }, 'POST /versions/v1/rules': { id: 'r9' } });
    renderApp(<AddRuleButton versionId="v1" documentId="d1" programs={VERSION.programs} catalog={catalog} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add a policy rule' }));
    await userEvent.type(screen.getByLabelText('Where does this rule come from?'), 'Call with the lender');
    await userEvent.type(screen.getByLabelText('Short name'), 'Owns premises');
    await userEvent.type(screen.getByLabelText('Question to ask the applicant'), 'Does the business own its premises?');
    await userEvent.click(screen.getByRole('radio', { name: 'is at least' }));
    await userEvent.type(screen.getByLabelText('Number'), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Add policy rule' }));
    await screen.findByRole('button', { name: 'Add a policy rule' });
    const [question, rule] = posted(calls);
    expect(question).toEqual(['/api/versions/v1/new-field', expect.objectContaining({ reviewerSource: 'Call with the lender', useAnyway: false })]);
    expect(rule![1]).toMatchObject({ field: 'business.owns_premises', reviewerSource: 'Call with the lender' });
  });
});
