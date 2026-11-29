import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LENDERS } from '../../../../test/lenders';
import { renderApp, stubApi } from '../../../../test/render';
import { LenderActions } from '../lender-actions';

describe('LenderActions', () => {
  it('offers the lender’s way into a draft once the lenders have loaded', async () => {
    stubApi({ 'GET /lenders': LENDERS });
    renderApp(<LenderActions lenderId="l1" />);
    expect(await screen.findByRole('link', { name: 'Continue draft 3' })).toBeInTheDocument();
  });
});
