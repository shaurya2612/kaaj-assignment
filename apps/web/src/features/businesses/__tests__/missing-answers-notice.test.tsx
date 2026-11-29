import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { renderApp } from '../../../../test/render';
import { MissingAnswersNotice } from '../missing-answers-notice';

const contracts = field('credit.recent_contract_count', 'Recent equipment contracts', 'number', { scope: 'profile' });
const leaseback = field('loan.is_sale_leaseback', 'Sale-leaseback or cash-out', 'boolean', { scope: 'deal' });

describe('MissingAnswersNotice', () => {
  it('says how many answers are missing and links to each page that has some, without listing them', () => {
    renderApp(<MissingAnswersNotice app={{ id: 'a1', businessId: 'b1' }} missing={[contracts, leaseback]} />);
    expect(screen.getByText('Lenders weren’t checked: 2 answers are missing')).toBeInTheDocument();
    expect(screen.queryByText(/Recent equipment contracts/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add business details (1)' })).toHaveAttribute(
      'href',
      '/businesses/b1/edit?missing=credit.recent_contract_count&from=%2Fbusinesses%2Fb1%2Fapplications%2Fa1',
    );
    expect(screen.getByRole('link', { name: 'Add loan details (1)' })).toHaveAttribute('href', '/businesses/b1/applications/a1/edit?missing=loan.is_sale_leaseback');
  });

  it('checks lenders straight after saving when only business details are missing', () => {
    renderApp(<MissingAnswersNotice app={{ id: 'a1', businessId: 'b1' }} missing={[contracts]} />);
    expect(screen.getByRole('link', { name: 'Add business details (1)' }).getAttribute('href')).toContain('check=a1');
    expect(screen.queryByRole('link', { name: /Add loan details/ })).not.toBeInTheDocument();
  });
});
