import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { LENDERS, lender, version } from '../../../../test/lenders';
import { renderApp, stubApi } from '../../../../test/render';
import { EditDraftButton } from '../edit-draft-button';

describe('EditDraftButton', () => {
  it('opens the draft already in review instead of starting another (D-060)', () => {
    renderApp(<EditDraftButton lender={LENDERS[1]!} />);
    expect(screen.getByRole('link', { name: 'Continue draft 3' })).toHaveAttribute('href', '/lenders/versions/h3');
  });

  it('copies the published version into a new draft', async () => {
    const calls = stubApi({ 'POST /versions/b/clone': { policyVersionId: 'c', versionNo: 3 } });
    const l = lender({ id: 'l', name: 'Harbor', versions: [version({ id: 'b', versionNo: 2, status: 'published' })] });
    renderApp(<EditDraftButton lender={l} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit as new draft' }));
    expect(await screen.findByText('other page')).toBeInTheDocument();
    expect(calls[0]!.url).toBe('/api/versions/b/clone');
  });

  it('shows nothing when there’s neither a draft nor a published version', () => {
    const { container } = renderApp(<EditDraftButton lender={lender({ id: 'l', name: 'Empty' })} />);
    expect(container).toBeEmptyDOMElement();
  });
});
