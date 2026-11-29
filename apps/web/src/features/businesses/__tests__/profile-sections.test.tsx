import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { renderApp } from '../../../../test/render';
import { ProfileSections } from '../profile-sections';

describe('ProfileSections', () => {
  it('groups profile questions under business, guarantor and credit, with their problems', () => {
    const fields = [field('business.state', 'State', 'select', { optionsSource: 'us_states' }), field('guarantor.fico', 'Credit score', 'number', { question: 'What is the credit score?' })];
    renderApp(<ProfileSections fields={fields} values={{}} errors={{ 'guarantor.fico': 'Answer this question.' }} onChange={() => {}} />);
    expect(screen.getByText('Business details')).toBeInTheDocument();
    expect(screen.getByText('Personal guarantor')).toBeInTheDocument();
    expect(screen.queryByText('Business credit')).not.toBeInTheDocument();
    expect(screen.getByText('Answer this question.')).toBeInTheDocument();
  });
});
