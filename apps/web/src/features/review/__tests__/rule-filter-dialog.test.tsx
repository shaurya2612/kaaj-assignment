import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { VERSION } from '../../../../test/version';
import { RuleFilterDialog } from '../rule-filter-dialog';
import { NO_FILTERS } from '../rule-filters';

describe('RuleFilterDialog', () => {
  it('lists each choice with how many rules it has, and applies a tick', async () => {
    const onChange = vi.fn();
    render(<RuleFilterDialog rules={VERSION.rules} programs={VERSION.programs} value={NO_FILTERS} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    expect(screen.getByRole('group', { name: 'Program' })).toHaveTextContent('For every deal 2');
    expect(screen.getByLabelText('No flags 2')).not.toBeChecked();
    await userEvent.click(screen.getByLabelText('No flags 2'));
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTERS, checks: ['clear'] });
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeDisabled();
  });

  it('shows how many choices are set, and clears them', async () => {
    const onChange = vi.fn();
    render(<RuleFilterDialog rules={VERSION.rules} programs={VERSION.programs} value={{ ...NO_FILTERS, statuses: ['pending'] }} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Filters, 1 set' }));
    expect(screen.getByLabelText('Not reviewed 2')).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onChange).toHaveBeenCalledWith(NO_FILTERS);
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('leaves out the program choice when the policy has no programs', async () => {
    render(<RuleFilterDialog rules={VERSION.rules} programs={[]} value={NO_FILTERS} onChange={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    expect(screen.queryByRole('group', { name: 'Program' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Checks' })).toBeInTheDocument();
  });
});
