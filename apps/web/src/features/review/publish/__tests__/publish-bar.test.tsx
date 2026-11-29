import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../../test/render';
import { VERSION } from '../../../../../test/version';
import { PublishBar, publishWords } from '../publish-bar';

describe('publishWords', () => {
  it('says what publishing does', () => {
    const version = { ...VERSION, rules: [...VERSION.rules, { ...VERSION.rules[0]!, id: 'r4', reviewStatus: 'rejected' as const }] };
    expect(publishWords(version)).toBe('3 policy rules will be published · 2 go in as read · 1 rejected rule is left out');
  });
});

describe('PublishBar', () => {
  it('waits for open sentences, saying how many', () => {
    renderApp(<PublishBar version={VERSION} openClauses={2} />);
    expect(screen.getByRole('button', { name: 'Publish version 2' })).toBeDisabled();
    expect(screen.getByText('Decide on 2 sentences before publishing.')).toBeInTheDocument();
  });

  it('publishes', async () => {
    const calls = stubApi({ 'POST /versions/v1/publish': { archivedVersionId: null } });
    renderApp(<PublishBar version={VERSION} openClauses={0} />);
    await userEvent.click(screen.getByRole('button', { name: 'Publish version 2' }));
    await waitFor(() => expect(calls.map((c) => c.url)).toContain('/api/versions/v1/publish'));
  });
});
