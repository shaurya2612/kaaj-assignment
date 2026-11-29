import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../../test/catalog';
import { renderApp } from '../../../../../test/render';
import { rule } from '../../../../../test/version';
import { DiffLineRow } from '../diff-line';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const fico = (value: number) => rule({ id: `f${value}`, operator: 'min', field: 'guarantor.fico', value, severity: 'hard', source: { page: 2, quote: 'FICO' } });
const draw = (line: Parameters<typeof DiffLineRow>[0]['line']) => renderApp(<ul><DiffLineRow line={line} vocab={catalog.vocab} /></ul>);

describe('DiffLineRow', () => {
  it('says an unchanged rule plainly, with a link to its page', () => {
    draw({ kind: 'same', rule: fico(680) });
    expect(screen.getByRole('listitem')).toHaveTextContent('Guarantor credit score must be at least 680.');
    expect(screen.getByRole('button', { name: 'Show page 2 of the policy' })).toBeInTheDocument();
  });

  it('marks added and removed rules for screen readers too', () => {
    draw({ kind: 'removed', rule: fico(640) });
    expect(screen.getByRole('listitem')).toHaveTextContent('Removed: Guarantor credit score must be at least 640.');
    expect(screen.getByRole('listitem')).toHaveClass('line-through');
  });

  it('shows a changed rule’s old sentence above its new one, highlighting the changed words', () => {
    draw({ kind: 'changed', before: fico(660), after: fico(680) });
    const [before, after] = screen.getAllByRole('listitem');
    expect(before).toHaveTextContent('Removed: Guarantor credit score must be at least 660.');
    expect(after).toHaveTextContent('Added: Guarantor credit score must be at least 680.');
    expect(screen.getByText('680.')).toHaveClass('font-semibold');
  });
});
