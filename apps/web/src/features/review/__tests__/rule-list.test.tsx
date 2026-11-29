import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { renderApp } from '../../../../test/render';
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
});
