import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { clause, VERSION } from '../../../../test/version';
import { NewRuleDialog, type QuestionCheck } from '../new-rule-dialog';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const idle = { review: null, checking: false, onClear: () => {}, onAddAnyway: () => {} };
const open = (check: Partial<QuestionCheck> = {}) => {
  const onSubmit = vi.fn();
  render(<NewRuleDialog clause={clause({})} programs={VERSION.programs} catalog={catalog} saving={false} check={{ ...idle, ...check }} onClose={() => {}} onSubmit={onSubmit} />);
  return onSubmit;
};

describe('NewRuleDialog', () => {
  it('adds a requirement on a new question', async () => {
    const onSubmit = open();
    expect(screen.getByRole('dialog', { name: 'Add a policy rule' })).toHaveTextContent('this sentence from the policy: “No judgments over $25,000.”');
    await userEvent.type(screen.getByLabelText('Short name'), 'Largest judgment');
    await userEvent.type(screen.getByLabelText('Question to ask the applicant'), 'Largest judgment?');
    await userEvent.click(screen.getByRole('radio', { name: 'is at most' }));
    await userEvent.type(screen.getByLabelText('Number'), '25000');
    expect(screen.getByLabelText('Preview')).toHaveTextContent('RequiredLargest judgment at most 25,000');
    await userEvent.click(screen.getByRole('button', { name: 'Add policy rule' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ fieldKey: null, check: 'max', number: 25000, newField: expect.objectContaining({ label: 'Largest judgment' }) }));
  });

  it('offers the comparisons that suit an existing question, and blocks until complete', async () => {
    const onSubmit = open();
    await userEvent.click(screen.getByLabelText('Which question does it check?'));
    await userEvent.click(screen.getByRole('option', { name: 'Has judgments' }));
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['must be Yes', 'must be No', 'Required', 'Preferred']);
    expect(screen.getByRole('button', { name: 'Add policy rule' })).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: 'must be No' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add policy rule' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ fieldKey: 'guarantor.has_judgments', check: 'is_false' }));
  });

  it('clears the answer when the question changes, and labels the box for the new one', async () => {
    open();
    await userEvent.click(screen.getByLabelText('Which question does it check?'));
    await userEvent.click(screen.getByRole('option', { name: 'Loan amount' }));
    expect(screen.getByText('Asks: “Loan amount?”')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'is at most' }));
    await userEvent.type(screen.getByLabelText('Amount ($)'), '500');
    expect(screen.getByLabelText('Preview')).toHaveTextContent('RequiredLoan amount at most $500');
    await userEvent.click(screen.getByLabelText('Which question does it check?'));
    await userEvent.click(screen.getByRole('option', { name: 'Guarantor credit score' }));
    expect(screen.queryByLabelText('Preview')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'is at least' }));
    expect(screen.getByLabelText('Number')).toHaveValue(null);
  });

  it('shows why a new question was refused, and fills in the suggested wording', async () => {
    const onClear = vi.fn();
    open({ onClear, review: { verdict: 'irrelevant', reason: 'Food says nothing about judgments.', duplicateOf: null, suggestion: { label: 'Judgments over $25,000', question: 'Any judgment over $25,000?' } } });
    expect(screen.getByRole('alert')).toHaveTextContent('This question doesn’t check the sentence');
    await userEvent.click(screen.getByRole('button', { name: 'Use the suggested wording' }));
    expect(screen.getByLabelText('Short name')).toHaveValue('Judgments over $25,000');
    expect(screen.getByLabelText('Question to ask the applicant')).toHaveValue('Any judgment over $25,000?');
    expect(onClear).toHaveBeenCalled();
  });

  it('says when it is checking the question', () => {
    open({ checking: true });
    expect(screen.getByRole('button', { name: 'Checking the question…' })).toBeDisabled();
  });
});
