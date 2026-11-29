import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { renderApp, stubApi } from '../../../../test/render';
import { VERSION } from '../../../../test/version';
import { RuleList } from '../rule-list';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const list = () => renderApp(<RuleList rules={VERSION.rules} programs={VERSION.programs} catalog={catalog} versionId="v1" documentId="d1" readOnly={false} />);

describe('RuleList', () => {
  it('groups requirements: every deal first, then programs in rank order with when they apply', () => {
    list();
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['For every deal', 'Established Practice', 'New Practice']);
    const est = screen.getByRole('region', { name: 'Established Practice' });
    expect(within(est).getByText('Applies when Years in business is at least 3 years.')).toBeInTheDocument();
    expect(within(est).getByText('Rates from 7.25%.')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'New Practice' })).getByText('No policy rules of its own.')).toBeInTheDocument();
  });

  it('puts flagged requirements first and narrows to those needing a look', async () => {
    list();
    const everyDeal = screen.getByRole('region', { name: 'For every deal' });
    expect(within(everyDeal).getAllByRole('article')[0]).toHaveAccessibleName('Required: Loan amount at most $750,000');
    await userEvent.click(screen.getByRole('radio', { name: 'Flagged by checks 1' }));
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });

  it('stops ranking a flagged requirement first once it has been approved', () => {
    const flag = [{ code: 'reads_differently', message: 'x' }];
    const rules = VERSION.rules.map((r) =>
      r.id === 'r2' ? { ...r, reviewStatus: 'approved' as const } : r.id === 'r3' ? { ...r, reviewStatus: 'pending' as const, flags: flag } : r,
    );
    renderApp(<RuleList rules={rules} programs={VERSION.programs} catalog={catalog} versionId="v1" documentId="d1" readOnly={false} />);
    expect(within(screen.getByRole('region', { name: 'For every deal' })).getAllByRole('article')[0]).toHaveAccessibleName('Required: State is not NV');
    expect(screen.getByRole('radio', { name: 'Flagged by checks 1' })).toBeInTheDocument();
  });

  it('narrows to unreviewed requirements', async () => {
    list();
    await userEvent.click(screen.getByRole('radio', { name: 'Not reviewed yet 2' }));
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('offers adding a rule of one’s own on a draft, not on a published version', () => {
    list();
    expect(screen.getByRole('button', { name: 'Add a policy rule' })).toBeInTheDocument();
    document.body.innerHTML = '';
    renderApp(<RuleList rules={VERSION.rules} programs={VERSION.programs} catalog={catalog} versionId="v1" documentId="d1" readOnly />);
    expect(screen.queryByRole('button', { name: 'Add a policy rule' })).not.toBeInTheDocument();
  });

  it('approves every unflagged rule not reviewed yet in one go (D-061)', async () => {
    const calls = stubApi({ 'PATCH /rules/r1': {} });
    list();
    await userEvent.click(screen.getByRole('radio', { name: /Not reviewed yet/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    await userEvent.click(screen.getByLabelText(/^No flags/));
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('radio', { name: 'Not reviewed yet 1' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all 1 shown' }));
    await userEvent.click(screen.getByRole('button', { name: 'Approve 1' }));
    await vi.waitFor(() => expect(calls.filter((c) => c.init?.method === 'PATCH').map((c) => c.url)).toEqual(['/api/rules/r1']));
  });

  it('keeps only shown rules selected, so hidden ones are never acted on', async () => {
    list();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all 3 shown' }));
    expect(screen.getByText('3 of 3 selected')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /Flagged by checks/ }));
    expect(screen.getByText('1 of 1 selected')).toBeInTheDocument();
  });

  it('searches the rules by their words, program or PDF sentence, and says when nothing matches', async () => {
    list();
    const search = screen.getByRole('searchbox', { name: 'Search policy rules' });
    await userEvent.type(search, 'credit score');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'All 1' })).toBeInTheDocument();
    await userEvent.clear(search);
    await userEvent.type(search, 'established');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    await userEvent.clear(search);
    await userEvent.type(search, 'boats');
    expect(screen.getByText('No policy rules match “boats”.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear the search' }));
    expect(screen.getAllByRole('article')).toHaveLength(3);
  });

  it('opens on the flagged rules when the address asks for them', () => {
    renderApp(<RuleList rules={VERSION.rules} programs={VERSION.programs} catalog={catalog} versionId="v1" documentId="d1" readOnly={false} />, {
      path: '/lenders/versions/:id',
      route: '/lenders/versions/v1?show=flagged',
    });
    expect(screen.getByRole('radio', { name: 'Flagged by checks 1', checked: true })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });

  it('says when the filters match nothing, and clears them', async () => {
    list();
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    await userEvent.click(screen.getByLabelText(/^Preferred/));
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText(/No policy rules match these filters/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getAllByRole('article')).toHaveLength(3);
  });
});
