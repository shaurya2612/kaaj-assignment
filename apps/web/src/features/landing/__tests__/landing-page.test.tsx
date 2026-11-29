import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../../../test/render';
import { LandingPage } from '../landing-page';

describe('LandingPage', () => {
  it('renders the slim header, hero, three steps, eight features, and portal CTAs', () => {
    renderApp(<LandingPage />);
    expect(screen.getByRole('link', { name: /Lender Match/ })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Lenders' })).toHaveAttribute('href', '/lenders');
    expect(screen.getByRole('link', { name: 'Businesses' })).toHaveAttribute('href', '/businesses');
    expect(screen.getByRole('radiogroup', { name: 'Colour theme' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Match every loan request to the lenders that will fund it, and see why.',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'From lender PDF to clear match results in three steps' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Built for credit teams and deal operators' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open business portal' })).toHaveAttribute('href', '/businesses');
    expect(screen.getByRole('link', { name: 'Open lender portal' })).toHaveAttribute('href', '/lenders');
  });
});
