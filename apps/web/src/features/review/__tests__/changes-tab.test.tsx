import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Tabs, TabsList } from '@/components/ui/tabs';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { diffApi } from '../../../../test/diff';
import { renderApp, stubApi } from '../../../../test/render';
import { VERSION } from '../../../../test/version';
import { ChangesTab } from '../changes-tab';

describe('ChangesTab', () => {
  it('counts the changes on its tab and shows them when picked', async () => {
    stubApi(diffApi());
    renderApp(
      <Tabs defaultValue="other">
        <TabsList>
          <ChangesTab.Trigger versionId="v1" />
        </TabsList>
        <ChangesTab.Content versionId="v1" programs={VERSION.programs} catalog={buildCatalog(FIELDS, TAXONOMY)} />
      </Tabs>,
    );
    const tab = await screen.findByRole('tab', { name: 'What changed 5' });
    await userEvent.click(tab);
    expect(await screen.findByRole('heading', { name: 'Policy rules added 1' })).toBeInTheDocument();
  });
});
