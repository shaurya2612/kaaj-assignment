import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { renderApp } from '../../../../test/render';
import { VERSION } from '../../../../test/version';
import { ReviewTabs } from '../review-tabs';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const tabs = (route: string, openClauses: number) =>
  renderApp(<ReviewTabs version={VERSION} catalog={catalog} openClauses={openClauses} />, { path: '/lenders/versions/:id', route });

describe('ReviewTabs', () => {
  it('opens on the sentences to decide when there are some, else on the policy rules', () => {
    tabs('/lenders/versions/v1', 2);
    expect(screen.getByRole('tab', { name: /Sentences without a rule/, selected: true })).toHaveTextContent('2');
  });

  it('opens the tab named in the address, ignoring unknown ones', () => {
    tabs('/lenders/versions/v1?tab=mine', 0);
    expect(screen.getByRole('tab', { name: /Your decisions/, selected: true })).toBeInTheDocument();
  });

  it('falls back to the policy rules for an unknown tab', () => {
    tabs('/lenders/versions/v1?tab=nope', 0);
    expect(screen.getByRole('tab', { name: /Policy rules/, selected: true })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Policy rules 3', 'Sentences without a rule ', 'Your decisions 2']);
  });
});
