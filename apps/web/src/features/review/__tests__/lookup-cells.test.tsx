import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConditionCell, MaxCell } from '../lookup-cells';

describe('ConditionCell', () => {
  it('edits a range, with an empty box meaning no limit', async () => {
    const onChange = vi.fn();
    render(<ConditionCell matcher={{ between: [12, null] }} label="Row 5 Equipment age" options={null} onChange={onChange} />);
    expect(screen.getByLabelText('Row 5 Equipment age to')).toHaveValue(null);
    await userEvent.type(screen.getByLabelText('Row 5 Equipment age from'), '3');
    expect(onChange).toHaveBeenLastCalledWith({ between: [123, null] });
    await userEvent.clear(screen.getByLabelText('Row 5 Equipment age from'));
    expect(onChange).toHaveBeenLastCalledWith({ between: [null, null] });
  });

  it('picks one value from the question’s options', async () => {
    const onChange = vi.fn();
    render(<ConditionCell matcher={{ eq: 'TX' }} label="Row 1 State" options={[{ value: 'TX', label: 'TX' }, { value: 'CA', label: 'CA' }]} onChange={onChange} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Row 1 State' }));
    await userEvent.click(screen.getByRole('option', { name: 'CA' }));
    expect(onChange).toHaveBeenCalledWith({ eq: 'CA' });
  });
});

describe('MaxCell', () => {
  it('edits the most allowed, or marks the row not offered', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<MaxCell max={36} label="Row 4 Term at most" onChange={onChange} />);
    await userEvent.type(screen.getByLabelText('Row 4 Term at most'), '0');
    expect(onChange).toHaveBeenLastCalledWith(360);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Not offered' }));
    expect(onChange).toHaveBeenLastCalledWith(null);
    rerender(<MaxCell max={null} label="Row 4 Term at most" onChange={onChange} />);
    expect(screen.getByLabelText('Row 4 Term at most')).toBeDisabled();
  });
});
