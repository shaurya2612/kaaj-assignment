import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../../../test/render';
import { HowItWorks } from '../how-it-works';

describe('HowItWorks', () => {
  it('explains the three-step workflow in plain language', () => {
    renderApp(<HowItWorks />);
    expect(screen.getByRole('heading', { name: 'From lender PDF to clear match results in three steps' })).toBeInTheDocument();
    expect(screen.getByText('A lender’s policy is read and checked by a person')).toBeInTheDocument();
    expect(screen.getByText('A business answers a few questions')).toBeInTheDocument();
    expect(screen.getByText('Every lender gives an answer with its reasons')).toBeInTheDocument();
  });
});
