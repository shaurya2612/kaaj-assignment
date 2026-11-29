import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Toaster } from '@/components/ui/sonner';
import { LENDERS } from '../../../../test/lenders';
import { renderApp, stubApi } from '../../../../test/render';
import { useEditAsNewDraft, useLenders } from '../use-lenders';

function Probe() {
  const lenders = useLenders();
  const edit = useEditAsNewDraft();
  return (
    <>
      <p>{lenders.data?.length ?? 0} lenders</p>
      <button onClick={() => edit.mutate('h2')}>Copy</button>
      <Toaster />
    </>
  );
}

describe('useLenders', () => {
  it('loads the lenders', async () => {
    stubApi({ 'GET /lenders': LENDERS });
    renderApp(<Probe />);
    expect(await screen.findByText('2 lenders')).toBeInTheDocument();
  });
});

describe('useEditAsNewDraft', () => {
  it('copies the version into a new draft and opens it', async () => {
    const calls = stubApi({ 'GET /lenders': LENDERS, 'POST /versions/h2/clone': { policyVersionId: 'h4', versionNo: 4 } });
    renderApp(<Probe />);
    await userEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(await screen.findByText('other page')).toBeInTheDocument();
    expect(calls.some((c) => c.url === '/api/versions/h2/clone' && c.init?.method === 'POST')).toBe(true);
  });

  it('says what went wrong when the copy fails', async () => {
    stubApi({ 'GET /lenders': LENDERS });
    renderApp(<Probe />);
    await userEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(await screen.findByText('This item no longer exists. It may have been removed.')).toBeInTheDocument();
  });
});
