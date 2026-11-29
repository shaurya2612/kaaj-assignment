import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AnswerInputs } from '../answer-inputs';

describe('AnswerInputs', () => {
  it('offers comparisons for the question and labels the amount by its unit', async () => {
    const onChange = vi.fn();
    render(<AnswerInputs check="max" number={5} codes={[]} field={{ inputType: 'currency', unit: 'USD' }} options={[]} onChange={onChange} />);
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['is at least', 'is at most']);
    await userEvent.type(screen.getByLabelText('Amount ($)'), '0');
    expect(onChange).toHaveBeenLastCalledWith({ number: 50 });
  });

  it('takes ratios as percentages', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<AnswerInputs check="min" number={0.5} codes={[]} field={{ inputType: 'number', unit: 'ratio' }} options={[]} onChange={onChange} />);
    expect(screen.getByLabelText('Percent')).toHaveValue(50);
    rerender(<AnswerInputs check="min" number={Number.NaN} codes={[]} field={{ inputType: 'number', unit: 'ratio' }} options={[]} onChange={onChange} />);
    await userEvent.type(screen.getByLabelText('Percent'), '6');
    expect(onChange).toHaveBeenLastCalledWith({ number: 0.06 });
  });

  it('shows the list picker for one-of checks', () => {
    render(<AnswerInputs check="in" number={Number.NaN} codes={['a']} field={{ inputType: 'select', unit: null }} options={[{ value: 'a', label: 'Alpha' }]} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Remove Alpha' })).toBeInTheDocument();
  });
});
