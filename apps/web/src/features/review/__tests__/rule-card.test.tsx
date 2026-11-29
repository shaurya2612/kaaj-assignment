import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { renderApp, stubApi } from '../../../../test/render';
import { rule } from '../../../../test/version';
import { isSelectClick, RuleCard } from '../rule-card';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const fico = rule({ id: 'r1', operator: 'min', field: 'guarantor.fico', value: 680, severity: 'hard' });
const bodies = (calls: { init?: RequestInit }[]) => calls.filter((c) => c.init?.method === 'PATCH').map((c) => JSON.parse(String(c.init!.body)));

describe('RuleCard', () => {
  it('shows the requirement as a sentence with the lender’s words', () => {
    renderApp(<RuleCard rule={fico} catalog={catalog} versionId="v1" readOnly={false} />);
    expect(screen.getByText('Policy rule').parentElement).toHaveTextContent('RequiredGuarantor credit score at least 680');
    expect(screen.getByText('Sentence from the policy').parentElement).toHaveTextContent('“Minimum FICO 680.”');
    expect(screen.getByText('“Minimum FICO 680.”')).toBeInTheDocument();
    expect(screen.getByText('Not reviewed')).toBeInTheDocument();
  });

  it('approves, rejects and changes a requirement', async () => {
    const calls = stubApi({ 'PATCH /rules/r1': { id: 'r1' } });
    renderApp(<RuleCard rule={fico} catalog={catalog} versionId="v1" readOnly={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await userEvent.click(screen.getByRole('button', { name: 'Change' }));
    await userEvent.clear(screen.getByLabelText('At least'));
    await userEvent.type(screen.getByLabelText('At least'), '700');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(bodies(calls)).toEqual([{ reviewStatus: 'approved' }, { reviewStatus: 'rejected' }, { value: 700 }]);
    expect(await screen.findByRole('button', { name: 'Change' })).toBeInTheDocument(); // the editor closes after saving
  });

  it('marks a rejected requirement as left out, and can undo it', async () => {
    const calls = stubApi({ 'PATCH /rules/r1': { id: 'r1' } });
    renderApp(<RuleCard rule={{ ...fico, reviewStatus: 'rejected' }} catalog={catalog} versionId="v1" readOnly={false} />);
    expect(screen.getByText('Left out when the policy is published.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Undo reject' }));
    expect(bodies(calls)).toEqual([{ reviewStatus: 'pending' }]);
  });

  it('swaps Approve for Undo approval once approved', async () => {
    const calls = stubApi({ 'PATCH /rules/r1': { id: 'r1' } });
    renderApp(<RuleCard rule={{ ...fico, reviewStatus: 'approved' }} catalog={catalog} versionId="v1" readOnly={false} />);
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Undo approval' }));
    expect(bodies(calls)).toEqual([{ reviewStatus: 'pending' }]);
  });

  it('offers no actions on a published version', () => {
    renderApp(<RuleCard rule={fico} catalog={catalog} versionId="v1" readOnly />);
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change' })).not.toBeInTheDocument();
  });

  it('lets a table change only how strict it is', async () => {
    const table = rule({ id: 'r9', operator: 'lookup', field: 'loan.amount', value: { dims: ['guarantor.fico'], rows: [] }, severity: 'hard' });
    renderApp(<RuleCard rule={table} catalog={catalog} versionId="v1" readOnly={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Change' }));
    expect(screen.getByRole('radio', { name: 'Preferred' })).toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
  });
});

describe('isSelectClick', () => {
  const div = document.createElement('div');
  const button = document.createElement('button');
  it('is a ⌘-click or Ctrl-click, not one on the card’s own controls', () => {
    expect(isSelectClick({ metaKey: true, ctrlKey: false, target: div })).toBe(true);
    expect(isSelectClick({ metaKey: false, ctrlKey: true, target: div })).toBe(true);
    expect(isSelectClick({ metaKey: false, ctrlKey: false, target: div })).toBe(false);
    expect(isSelectClick({ metaKey: true, ctrlKey: false, target: button })).toBe(false);
  });
});

describe('RuleCard selection', () => {
  it('selects the card on ⌘-click, but not on a plain click (D-062)', () => {
    const onSelectedChange = vi.fn();
    renderApp(<RuleCard rule={fico} catalog={catalog} versionId="v1" readOnly={false} selected={false} onSelectedChange={onSelectedChange} />);
    fireEvent.click(screen.getByText('“Minimum FICO 680.”'), { metaKey: true });
    expect(onSelectedChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByRole('article'));
    expect(onSelectedChange).toHaveBeenCalledTimes(1); // a plain click doesn't select
  });

  it('unselects a selected card on Ctrl-click, and leaves its buttons alone', () => {
    const onSelectedChange = vi.fn();
    stubApi({ 'PATCH /rules/r1': {} });
    renderApp(<RuleCard rule={fico} catalog={catalog} versionId="v1" readOnly={false} selected onSelectedChange={onSelectedChange} />);
    fireEvent.click(screen.getByRole('article'), { ctrlKey: true });
    expect(onSelectedChange).toHaveBeenLastCalledWith(false);
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }), { ctrlKey: true });
    expect(onSelectedChange).toHaveBeenCalledTimes(1);
  });
});

