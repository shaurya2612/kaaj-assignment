import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { rule } from '../../../../test/version';
import { RuleEditor } from '../rule-editor';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const setup = (r = rule({ id: 'r1', operator: 'min', field: 'guarantor.fico', value: 680, severity: 'hard' })) => {
  const onSave = vi.fn();
  render(<RuleEditor rule={r} catalog={catalog} saving={false} onSave={onSave} onCancel={() => {}} />);
  return onSave;
};

describe('RuleEditor', () => {
  it('saves a new threshold and strictness', async () => {
    const onSave = setup();
    await userEvent.clear(screen.getByLabelText('At least'));
    await userEvent.type(screen.getByLabelText('At least'), '700');
    await userEvent.click(screen.getByRole('radio', { name: 'Preferred' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(onSave).toHaveBeenCalledWith({ severity: 'soft', value: 700 });
  });

  it('says what is wrong and won’t save an empty amount', async () => {
    const onSave = setup();
    await userEvent.clear(screen.getByLabelText('At least'));
    expect(screen.getByText('Enter a number.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('labels amounts in dollars and edits a list of choices', async () => {
    setup(rule({ id: 'r2', operator: 'max', field: 'loan.amount', value: 5, severity: 'hard' }));
    expect(screen.getByLabelText('At most ($)')).toHaveValue(5);
    document.body.innerHTML = '';
    const onSave = setup(rule({ id: 'r3', operator: 'not_in', field: 'business.industry', value: ['cannabis', 'dental_practice'], severity: 'hard' }));
    expect(screen.getByText('None of these')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove Cannabis' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(onSave).toHaveBeenCalledWith({ value: ['dental_practice'] });
  });
});
