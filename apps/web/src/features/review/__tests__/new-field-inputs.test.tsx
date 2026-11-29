import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { NewFieldInputs } from '../new-field-inputs';
import type { NewFieldForm } from '../new-rule';

let latest: NewFieldForm | undefined;
function Harness() {
  const [value, setValue] = useState<NewFieldForm>({ label: '', question: '', inputType: 'number', group: 'business' });
  latest = value;
  return <NewFieldInputs value={value} onChange={setValue} />;
}

describe('NewFieldInputs', () => {
  it('collects what the question is about, its name, wording and answer', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByLabelText('About'));
    await userEvent.click(screen.getByRole('option', { name: 'The guarantor' }));
    await userEvent.click(screen.getByLabelText('Answer'));
    await userEvent.click(screen.getByRole('option', { name: 'Yes or no' }));
    await userEvent.type(screen.getByLabelText('Short name'), 'Owns home');
    await userEvent.type(screen.getByLabelText('Question to ask the applicant'), 'Does the guarantor own a home?');
    expect(latest).toEqual({ label: 'Owns home', question: 'Does the guarantor own a home?', inputType: 'boolean', group: 'guarantor' });
  });
});
