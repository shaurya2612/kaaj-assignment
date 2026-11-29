import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../../test/catalog';
import { diffApi } from '../../../../../test/diff';
import { renderApp, stubApi } from '../../../../../test/render';
import { VERSION } from '../../../../../test/version';
import { PublishReview } from '../publish-review';

const catalog = buildCatalog(FIELDS, TAXONOMY);
Element.prototype.scrollIntoView ??= () => {};

describe('PublishReview', () => {
  it('opens on the changes against the version used for matching, with the whole policy one click away', async () => {
    stubApi(diffApi());
    renderApp(<PublishReview version={VERSION} catalog={catalog} openClauses={0} />);
    expect(await screen.findByText('5 changes')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Changes' })).toBeChecked();
    expect(screen.getByRole('region', { name: 'For every deal' })).not.toHaveTextContent('State can');
    await userEvent.click(screen.getByRole('radio', { name: 'Whole policy' }));
    expect(screen.getByRole('region', { name: 'For every deal' })).toHaveTextContent('State can');
    await userEvent.click(screen.getByRole('button', { name: 'Show the checklist' }));
    expect(screen.getByText('Unclear')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish version 2' })).toBeEnabled();
  });

  it('shows a first version as the whole policy, with no comparison', async () => {
    stubApi(diffApi({ publishedVersionId: null, diff: null }));
    renderApp(<PublishReview version={VERSION} catalog={catalog} openClauses={0} />);
    expect(await screen.findByText('First version')).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Changes' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'For every deal' })).toHaveTextContent('Loan amount must be at most $750,000.');
  });
});
