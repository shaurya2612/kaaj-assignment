import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LENDERS } from '../../../../test/lenders';
import { renderApp, stubApi } from '../../../../test/render';
import { LenderPage } from '../lender-page';

const open = (id: string) => renderApp(<LenderPage />, { path: '/lenders/:id', route: `/lenders/${id}` });

describe('LenderPage', () => {
  it('says where the policy stands and lists its versions', async () => {
    stubApi({ 'GET /lenders': LENDERS });
    open('l1');
    expect(await screen.findByRole('heading', { name: 'Harbor Point Leasing' })).toBeInTheDocument();
    expect(screen.getByText('Version 2 is used for matching. Draft 3 is waiting for review.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue draft 3' })).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(4);
  });

  it('says when nothing is published yet', async () => {
    stubApi({ 'GET /lenders': LENDERS });
    open('l2');
    expect(await screen.findByText(/Nothing is published yet/)).toBeInTheDocument();
  });

  it('says so in words when the lender is gone', async () => {
    stubApi({ 'GET /lenders': LENDERS });
    open('nope');
    expect(await screen.findByText('This lender no longer exists. It may have been removed.')).toBeInTheDocument();
  });
});
