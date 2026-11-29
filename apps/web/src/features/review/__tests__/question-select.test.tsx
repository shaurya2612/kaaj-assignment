import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { QuestionSelect } from '../question-select';

describe('QuestionSelect', () => {
  it('lists questions a rule can check, marks ones new in this draft, and shows the chosen wording', async () => {
    const catalog = buildCatalog([...FIELDS, { ...FIELDS[5]!, key: 'guarantor.owns_home', label: 'Owns home', status: 'provisional' }], TAXONOMY);
    const onChange = vi.fn();
    const { rerender } = render(<QuestionSelect value={null} catalog={catalog} onChange={onChange} />);
    await userEvent.click(screen.getByLabelText('Which question does it check?'));
    expect(screen.getByRole('option', { name: /Owns home/ })).toHaveTextContent('Owns home (new in this draft)');
    await userEvent.click(screen.getByRole('option', { name: 'Loan amount' }));
    expect(onChange).toHaveBeenCalledWith('loan.amount');
    rerender(<QuestionSelect value="loan.amount" catalog={catalog} onChange={onChange} />);
    expect(screen.getByText('Asks: “Loan amount?”')).toBeInTheDocument();
  });
});
