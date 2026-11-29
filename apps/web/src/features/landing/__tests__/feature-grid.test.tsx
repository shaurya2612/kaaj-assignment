import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../../../test/render';
import { FeatureGrid } from '../feature-grid';

describe('FeatureGrid', () => {
  it('renders all eight platform feature cards', () => {
    renderApp(<FeatureGrid />);
    expect(screen.getByRole('heading', { name: 'Built for credit teams and deal operators' })).toBeInTheDocument();
    for (const title of [
      'Every sentence quoted',
      'Plain rules a person approves',
      'Versioned policies',
      'Decisions explained, never guessed',
      'Transparent fit score',
      'A few questions, not a long form',
      'Lenders checked in parallel',
      'Re-checked on policy updates',
    ]) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    }
  });
});
