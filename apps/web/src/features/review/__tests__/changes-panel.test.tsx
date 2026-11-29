import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { diffApi } from '../../../../test/diff';
import { renderApp, stubApi } from '../../../../test/render';
import { VERSION } from '../../../../test/version';
import { ChangesPanel } from '../changes-panel';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const open = () => renderApp(<ChangesPanel versionId="v1" programs={VERSION.programs} catalog={catalog} />);

describe('ChangesPanel', () => {
  it('shows what the draft changes since the published version', async () => {
    stubApi(diffApi());
    open();
    expect(await screen.findByText(/differently from version 1, the one used for matching/)).toHaveTextContent('The 4 other policy rules are the same.');
    expect(screen.getByRole('heading', { name: 'Policy rules added 1' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Policy rules changed 1' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Policy rules removed 1' })).toBeInTheDocument();
    expect(screen.getByText('Startup')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Programs changed 1' })).toBeInTheDocument();
  });

  it('says so when nothing changed', async () => {
    const none = { programs: { added: [], removed: [], changed: [] }, rules: { added: [], removed: [], changed: [], unchanged: 3 } };
    stubApi(diffApi({ publishedVersionId: 'v0', diff: none }));
    open();
    expect(await screen.findByText('Nothing changed since version 1, the one used for matching. All 3 policy rules are the same.')).toBeInTheDocument();
  });

  it('says there’s nothing to compare with when nothing is published', async () => {
    stubApi(diffApi({ publishedVersionId: null, diff: null }));
    open();
    expect(await screen.findByText(/has no published policy yet/)).toBeInTheDocument();
  });

  it('says so in words when the comparison can’t be loaded', async () => {
    stubApi({});
    open();
    expect(await screen.findByText(/Couldn’t compare this draft/)).toBeInTheDocument();
  });

});
