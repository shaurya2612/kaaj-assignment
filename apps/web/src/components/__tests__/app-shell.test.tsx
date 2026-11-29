import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../../test/render';
import { BusinessShell, LenderShell } from '../app-shell';

describe('AppShell', () => {
  it('shows the lender portal navigation, switcher and theme control', () => {
    renderApp(<LenderShell />, { path: '/lenders', route: '/lenders' });
    expect(screen.getByRole('link', { name: /Lender Match/ })).toHaveAttribute('href', '/');
    expect(screen.getByText('Lender portal')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Lenders' })).toHaveAttribute('href', '/lenders');
    expect(screen.getByRole('link', { name: 'Upload a policy' })).toHaveAttribute('href', '/lenders/upload');
    expect(screen.getByRole('link', { name: 'Switch to the business portal' })).toHaveAttribute('href', '/businesses');
    expect(screen.getByRole('radiogroup', { name: 'Colour theme' })).toBeInTheDocument();
  });

  it('widens the lender portal for reviewing, where the policy sits beside the rules', () => {
    renderApp(<LenderShell />, { path: '/lenders/versions/:id', route: '/lenders/versions/v1' });
    expect(screen.getByRole('main')).toHaveClass('max-w-[96rem]');
  });

  it('shows the business portal navigation, switcher and theme control', () => {
    renderApp(<BusinessShell />, { path: '/businesses', route: '/businesses' });
    expect(screen.getByRole('link', { name: /Lender Match/ })).toHaveAttribute('href', '/');
    expect(screen.getByText('Business portal')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Businesses' })).toHaveAttribute('href', '/businesses');
    expect(screen.getByRole('link', { name: 'Add a business' })).toHaveAttribute('href', '/businesses/new');
    expect(screen.getByRole('link', { name: 'Switch to the lender portal' })).toHaveAttribute('href', '/lenders');
    expect(screen.getByRole('radiogroup', { name: 'Colour theme' })).toBeInTheDocument();
  });
});
