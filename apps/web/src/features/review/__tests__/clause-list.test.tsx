import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { renderApp } from '../../../../test/render';
import { VERSION } from '../../../../test/version';
import { ClauseList } from '../clause-list';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const list = (clauses = VERSION.unmapped) =>
  renderApp(<ClauseList clauses={clauses} programs={VERSION.programs} catalog={catalog} versionId="v1" documentId="d1" readOnly={false} />);

describe('ClauseList', () => {
  it('shows sentences waiting for a decision, counts decided ones, and folds other text away', () => {
    list();
    expect(within(screen.getByRole('region', { name: 'Waiting for a decision' })).getAllByRole('article')).toHaveLength(2);
    expect(screen.getByText('1 sentence is decided; see them under “Your decisions”.')).toBeInTheDocument();
    expect(screen.getByText('Other text in the policy (1), set aside because they aren’t conditions (headings, contact details, fine print)')).toBeInTheDocument();
    expect(screen.getByText('“All rights reserved.”')).not.toBeVisible();
  });

  it('says when every sentence has a decision', () => {
    list(VERSION.unmapped.filter((c) => c.resolution || c.category !== 'unmapped'));
    expect(screen.getByText('Every sentence has a decision.')).toBeInTheDocument();
  });
});
