import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../../test/render';
import { AppShell } from '../app-shell';

describe('AppShell', () => {
  it('shows the product name, navigation and the theme control', () => {
    renderApp(<AppShell />);
    expect(screen.getByRole('link', { name: /Lender Match/ })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Policies' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Colour theme' })).toBeInTheDocument();
  });
});
