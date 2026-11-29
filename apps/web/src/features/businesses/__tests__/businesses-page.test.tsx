import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../../../test/render';
import { BusinessesPage } from '../businesses-page';

describe('BusinessesPage', () => {
  it('shows the business portal placeholder and links to add a business or view lenders', () => {
    renderApp(<BusinessesPage />);
    expect(screen.getByRole('heading', { name: 'Businesses' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add a business' })).toHaveAttribute('href', '/businesses/new');
    expect(screen.getByRole('link', { name: 'Browse published lenders' })).toHaveAttribute('href', '/lenders');
  });
});
