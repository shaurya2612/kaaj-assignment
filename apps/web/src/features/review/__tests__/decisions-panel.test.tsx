import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { renderApp, stubApi } from '../../../../test/render';
import { VERSION } from '../../../../test/version';
import { DecisionsPanel } from '../decisions-panel';

const catalog = buildCatalog(FIELDS, TAXONOMY);

describe('DecisionsPanel', () => {
  it('lists each kind of decision with how to undo it', async () => {
    const calls = stubApi({ 'POST /unmapped/c3/reopen': { id: 'c3' }, 'PATCH /rules/r3': { id: 'r3' } });
    renderApp(<DecisionsPanel version={VERSION} catalog={catalog} readOnly={false} />);
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Sentences you decided on 1', 'Policy rules you approved 1']);
    await userEvent.click(screen.getByRole('button', { name: 'Undo this decision' }));
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(calls.map((c) => [c.init?.method, c.url, c.init?.body])).toEqual([
      ['POST', '/api/unmapped/c3/reopen', undefined],
      ['PATCH', '/api/rules/r3', '{"reviewStatus":"pending"}'],
    ]);
  });

  it('removes a rule the reviewer added', async () => {
    const calls = stubApi({ 'DELETE /rules/r6': null });
    const added = { ...VERSION.rules[0]!, id: 'r6', reviewStatus: 'edited' as const, reviewerSource: 'Lender email', source: null };
    renderApp(<DecisionsPanel version={{ ...VERSION, rules: [added], unmapped: [] }} catalog={catalog} readOnly={false} />);
    expect(screen.getByRole('heading', { name: 'Policy rules you added 1' })).toBeInTheDocument();
    expect(screen.getByText('Lender email')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove this rule' }));
    expect(calls.map((c) => [c.init?.method, c.url])).toEqual([['DELETE', '/api/rules/r6']]);
  });

  it('says when nothing has been decided', () => {
    renderApp(<DecisionsPanel version={{ ...VERSION, rules: [], unmapped: [] }} catalog={catalog} readOnly={false} />);
    expect(screen.getByText('You haven’t made any decisions on this draft yet.')).toBeInTheDocument();
  });
});
