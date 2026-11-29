import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../../test/render';
import { AppShell } from '../app-shell';

describe('AppShell', () => {
  it('shows the product name, navigation and the theme control', () => {
    renderApp(<AppShell />);
    expect(screen.getByRole('link', { name: /Lender Match/ })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Upload' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Lenders' })).toHaveAttribute('href', '/lenders');
    expect(screen.getByRole('radiogroup', { name: 'Colour theme' })).toBeInTheDocument();
  });

  it('widens the page for reviewing, where the policy sits beside the requirements', () => {
    renderApp(<AppShell />, { path: '/versions/:id', route: '/versions/v1' });
    expect(screen.getByRole('main')).toHaveClass('max-w-[96rem]');
  });
});
