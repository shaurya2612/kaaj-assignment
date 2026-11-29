import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../../test/render';
import { PortalSwitch } from '../portal-switch';

describe('PortalSwitch', () => {
  it('links both portals and marks the current one', () => {
    renderApp(<PortalSwitch current="businesses" />);
    expect(screen.getByRole('link', { name: 'Business portal' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Lender portal' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Lender portal' })).toHaveAttribute('href', '/lenders');
  });
});
