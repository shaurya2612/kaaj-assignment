import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Field } from '@/lib/api-types';
import { AnswersChangedNotice, changedLabels } from '../answers-changed-notice';

const fields = [
  { key: 'guarantor.fico', label: 'Guarantor credit score' },
  { key: 'loan.amount', label: 'Loan amount' },
] as Field[];

describe('changedLabels', () => {
  it('joins plain labels, and counts fields it has no label for instead of showing their keys', () => {
    expect(changedLabels(['guarantor.fico'], fields)).toBe('Guarantor credit score');
    expect(changedLabels(['guarantor.fico', 'loan.amount'], fields)).toBe('Guarantor credit score and Loan amount');
    expect(changedLabels(['guarantor.fico', 'x.a', 'x.b'], fields)).toBe('Guarantor credit score and 2 other answers');
    expect(changedLabels(['x.a'], undefined)).toBe('one other answer');
  });
});

describe('AnswersChangedNotice', () => {
  it('renders nothing when no answer changed', () => {
    const { container } = render(<AnswersChangedNotice changed={[]} fields={fields} checking={false} onCheckAgain={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('offers to check lenders again', async () => {
    const onCheckAgain = vi.fn();
    render(<AnswersChangedNotice changed={['loan.amount']} fields={fields} checking={false} onCheckAgain={onCheckAgain} />);
    expect(screen.getByText(/Loan amount changed after these results/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Check lenders again/ }));
    expect(onCheckAgain).toHaveBeenCalledOnce();
  });
});
