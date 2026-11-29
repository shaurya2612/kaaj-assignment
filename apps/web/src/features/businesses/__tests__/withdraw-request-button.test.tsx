import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { WithdrawRequestButton } from '../withdraw-request-button';

describe('WithdrawRequestButton', () => {
  it('asks first, explains what withdrawing means, and withdraws only on confirmation', async () => {
    const calls = stubApi({ 'POST /applications/a1/withdraw': { id: 'a1', status: 'withdrawn' } });
    renderApp(<WithdrawRequestButton applicationId="a1" businessId="b1" />);

    await userEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
    expect(screen.getByText(/won’t be checked again, even when a lender changes its policy/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(calls).toHaveLength(0);

    await userEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
    await userEvent.click(screen.getByRole('button', { name: 'Withdraw loan request' }));
    await waitFor(() => expect(calls.some((c) => c.init?.method === 'POST' && c.url.endsWith('/applications/a1/withdraw'))).toBe(true));
  });
});
