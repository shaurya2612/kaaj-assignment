import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Toaster } from '@/components/ui/sonner';
import { renderApp, stubApi } from '../../../../test/render';
import { useBulkReview } from '../use-bulk-review';

function Probe({ ids }: { ids: string[] }) {
  const bulk = useBulkReview('v1');
  return (
    <>
      <button onClick={() => bulk.mutate({ ids, action: 'approve' })}>Go</button>
      <Toaster />
    </>
  );
}

describe('useBulkReview', () => {
  it('changes each rule the way its card would, and says how many', async () => {
    const calls = stubApi({ 'PATCH /rules/r1': {}, 'PATCH /rules/r2': {} });
    renderApp(<Probe ids={['r1', 'r2']} />);
    await act(() => userEvent.click(screen.getByRole('button', { name: 'Go' })));
    expect(await screen.findByText('Approved: 2 policy rules.')).toBeInTheDocument();
    expect(calls.filter((c) => c.init?.method === 'PATCH').map((c) => c.init!.body)).toEqual(['{"reviewStatus":"approved"}', '{"reviewStatus":"approved"}']);
  });

  it('says how many couldn’t be saved', async () => {
    stubApi({ 'PATCH /rules/r1': {} });
    renderApp(<Probe ids={['r1', 'gone']} />);
    await act(() => userEvent.click(screen.getByRole('button', { name: 'Go' })));
    expect(await screen.findByText('Approved: 1 policy rule.')).toBeInTheDocument();
    expect(await screen.findByText('1 policy rule couldn’t be saved. Refresh the page and try them again.')).toBeInTheDocument();
  });
});
