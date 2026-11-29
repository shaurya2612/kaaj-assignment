import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../../../test/render';
import { LandingHero } from '../landing-hero';

describe('LandingHero', () => {
  it('shows the main headline, both portal links, and an example match preview', () => {
    renderApp(<LandingHero />);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Match every loan request to the lenders that will fund it, and see why.',
      }),
    ).toBeInTheDocument();
    const businessLink = screen.getByRole('link', { name: /Business portal/ });
    expect(businessLink).toHaveAttribute('href', '/businesses');
    expect(businessLink).toHaveTextContent('Check businesses against lenders');
    const lenderLink = screen.getByRole('link', { name: /Lender portal/ });
    expect(lenderLink).toHaveAttribute('href', '/lenders');
    expect(lenderLink).toHaveTextContent('Manage lender policies');
    expect(screen.getByText('Stearns Bank · Tier 2')).toBeInTheDocument();
    expect(screen.getByText('Needs more information')).toBeInTheDocument();
    expect(screen.getByText('Not eligible')).toBeInTheDocument();
  });
});
