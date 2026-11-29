import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { VERSION } from '../../../../test/version';
import { PublishButton } from '../publish-button';

describe('PublishButton', () => {
  it('waits for open sentences, saying how many', () => {
    renderApp(<PublishButton version={VERSION} openClauses={2} />);
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    expect(screen.getByText('Decide on 2 sentences first')).toBeInTheDocument();
  });

  it('says what publishing does, then publishes', async () => {
    const version = { ...VERSION, rules: [...VERSION.rules, { ...VERSION.rules[0]!, id: 'r4', reviewStatus: 'rejected' as const }] };
    const calls = stubApi({ 'POST /versions/v1/publish': { archivedVersionId: null } });
    renderApp(<PublishButton version={version} openClauses={0} />);
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
    const dialog = screen.getByRole('dialog', { name: 'Publish draft 2?' });
    expect(dialog).toHaveTextContent('3 policy rules will be published.');
    expect(dialog).toHaveTextContent('2 policy rules you haven’t reviewed go in as read.');
    expect(dialog).toHaveTextContent('1 rejected policy rule is left out.');
    expect(dialog).toHaveTextContent('listed under “Your decisions”');
    await userEvent.click(screen.getAllByRole('button', { name: 'Publish' }).at(-1)!);
    expect(calls.map((c) => c.url)).toEqual(['/api/versions/v1/publish']);
  });
});
