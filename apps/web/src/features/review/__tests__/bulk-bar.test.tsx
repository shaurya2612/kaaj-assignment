import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { VERSION } from '../../../../test/version';
import { BulkBar } from '../bulk-bar';

const [r1, r2, r3] = VERSION.rules as [typeof VERSION.rules[0], typeof VERSION.rules[0], typeof VERSION.rules[0]];
const bar = (selected: typeof VERSION.rules, more: { onSelect?: () => void; onAction?: () => void } = {}) =>
  render(<BulkBar shown={VERSION.rules} selected={selected} busy={false} onSelect={more.onSelect ?? (() => {})} onAction={more.onAction ?? (() => {})} />);

describe('BulkBar', () => {
  it('selects everything shown, or clears a full selection', async () => {
    const onSelect = vi.fn();
    const { unmount } = bar([], { onSelect });
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all 3 shown' }));
    expect(onSelect).toHaveBeenLastCalledWith(['r1', 'r2', 'r3']);
    unmount();
    bar(VERSION.rules, { onSelect });
    expect(screen.getByText('3 of 3 selected')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all 3 shown' }));
    expect(onSelect).toHaveBeenLastCalledWith([]);
  });

  it('offers only the actions every selected rule allows (D-061)', async () => {
    const onAction = vi.fn();
    bar([r1, r2], { onAction });
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Approve 2', 'Reject 2', 'Clear selection']);
    await userEvent.click(screen.getByRole('button', { name: 'Approve 2' }));
    expect(onAction).toHaveBeenCalledWith('approve');
  });

  it('says so when the selection has nothing in common', () => {
    bar([r1, { ...r3, reviewStatus: 'rejected' }]);
    expect(screen.getByText(/no action in common/)).toBeInTheDocument();
  });

  it('shows nothing when no rules are shown', () => {
    const { container } = render(<BulkBar shown={[]} selected={[]} busy={false} onSelect={() => {}} onAction={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
