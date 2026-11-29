import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { lender, version } from '../../../../test/lenders';
import { LenderPicker } from '../lender-picker';

const lenders = [
  lender({ id: 'l1', name: 'Harbor Point Leasing', versions: [version({ id: 'h1', versionNo: 1, status: 'published' })] }),
  lender({ id: 'l2', name: 'Cedar Medical Finance' }),
];

describe('LenderPicker', () => {
  it('suggests existing lenders while typing, and picking one makes it an update (D-051)', async () => {
    stubApi({ 'GET /lenders': lenders });
    const onChange = vi.fn();
    renderApp(<LenderPicker value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.type(screen.getByPlaceholderText('Lender name'), 'harb');
    expect(await screen.findByText('Has a live policy')).toBeInTheDocument();
    expect(screen.queryByText('Cedar Medical Finance')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: /Harbor Point Leasing/ }));
    expect(onChange).toHaveBeenCalledWith({ kind: 'existing', id: 'l1', name: 'Harbor Point Leasing' });
  });

  it('offers to add a name that is not there yet', async () => {
    stubApi({ 'GET /lenders': lenders });
    const onChange = vi.fn();
    renderApp(<LenderPicker value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.type(screen.getByPlaceholderText('Lender name'), 'Stearns Bank');
    await userEvent.click(await screen.findByRole('option', { name: 'Add “Stearns Bank”' }));
    expect(onChange).toHaveBeenCalledWith({ kind: 'new', name: 'Stearns Bank' });
  });
});
