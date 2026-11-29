import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { VERSION } from '../../../../test/version';
import { ChecklistPanel } from '../checklist-panel';

const catalog = buildCatalog(FIELDS, TAXONOMY);

describe('ChecklistPanel', () => {
  it('lists unclear items first, by label, with their notes in words', () => {
    render(<ChecklistPanel items={VERSION.coreChecklist} catalog={catalog} />);
    const rows = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(rows).toEqual([
      'Has judgmentsSets an amount, but “Has judgments” is yes/no.Unclear',
      'Guarantor credit scoreCovered',
      'Loan amountNot mentioned',
    ]);
  });

  it('says when there is no checklist', () => {
    render(<ChecklistPanel items={[]} catalog={catalog} />);
    expect(screen.getByText('There’s no checklist for this version.')).toBeInTheDocument();
  });
});
