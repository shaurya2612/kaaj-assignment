import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { renderApp } from '../../../../test/render';
import { VERSION } from '../../../../test/version';
import { RuleGroups } from '../rule-groups';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const groups = (props: { showEmpty: boolean; readOnly?: boolean; onSelect?: (id: string, on: boolean) => void }) =>
  renderApp(
    <RuleGroups rules={VERSION.rules} programs={VERSION.programs} catalog={catalog} versionId="v1" readOnly={props.readOnly ?? false} showEmpty={props.showEmpty} selected={new Set(['r1'])} onSelect={props.onSelect ?? (() => {})} />,
  );

describe('RuleGroups', () => {
  it('hides programs with nothing shown while the list is narrowed', () => {
    groups({ showEmpty: false });
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['For every deal', 'Established Practice']);
  });

  it('lets each rule be selected on a draft', async () => {
    const onSelect = vi.fn();
    groups({ showEmpty: true, onSelect });
    expect(screen.getByRole('checkbox', { name: 'Select: Required: Guarantor credit score at least 680' })).toBeChecked();
    await userEvent.click(screen.getByRole('checkbox', { name: /Loan amount/ }));
    expect(onSelect).toHaveBeenCalledWith('r2', true);
  });

  it('offers renaming each program on a draft, and no selection or renaming on a published version', () => {
    const { unmount } = groups({ showEmpty: true });
    expect(screen.getByRole('button', { name: 'Rename Established Practice' })).toBeInTheDocument();
    unmount();
    groups({ showEmpty: true, readOnly: true });
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Rename/ })).not.toBeInTheDocument();
  });
});
