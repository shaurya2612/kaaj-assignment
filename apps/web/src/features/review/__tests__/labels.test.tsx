import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { HINTS, SectionLabel, TabIntro } from '../labels';

describe('SectionLabel', () => {
  it('names the part of the card, and explains it on focus (D-057)', async () => {
    render(<SectionLabel hint={HINTS.sentence}>Sentence from the policy</SectionLabel>);
    expect(screen.getByText('Sentence from the policy')).toBeInTheDocument();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'About sentence from the policy' })).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('The lender’s own words, quoted from their PDF.');
  });
});

describe('TabIntro', () => {
  it('says what a tab is for', () => {
    render(<TabIntro>Rules the system checks.</TabIntro>);
    expect(screen.getByText('Rules the system checks.')).toBeInTheDocument();
  });
});
