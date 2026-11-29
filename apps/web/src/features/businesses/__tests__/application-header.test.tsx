import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ApplicationDetail } from '@/lib/business-api-types';
import { renderApp } from '../../../../test/render';
import { ApplicationHeader } from '../application-header';

const app = (status: ApplicationDetail['status']) =>
  ({
    id: 'a1',
    businessId: 'b1',
    businessName: 'Rivera Excavation',
    status,
    dealAnswers: { 'loan.amount': 120000, 'loan.term_months': 48, 'equipment.type': 'excavator', 'equipment.year': 2021 },
  }) as unknown as ApplicationDetail;

const taxonomy = { industries: [], equipmentTypes: [{ code: 'excavator', label: 'Excavator', parentCode: null, description: null }] };

describe('ApplicationHeader', () => {
  it('describes the request in plain words and offers the first check on a draft', async () => {
    const onCheck = vi.fn();
    renderApp(<ApplicationHeader app={app('draft')} taxonomy={taxonomy as never} canCheck starting={false} onCheck={onCheck} />);
    expect(screen.getByRole('heading', { name: '$120,000 · Excavator' })).toBeInTheDocument();
    expect(screen.getByText('48 months · 2021 model year')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Check lenders' }));
    expect(onCheck).toHaveBeenCalledOnce();
  });

  it('offers to check again once submitted, and no button while one is not allowed', () => {
    const { unmount } = renderApp(<ApplicationHeader app={app('submitted')} taxonomy={taxonomy as never} canCheck starting={false} onCheck={() => {}} />);
    expect(screen.getByRole('button', { name: 'Check lenders again' })).toBeInTheDocument();
    unmount();
    renderApp(<ApplicationHeader app={app('withdrawn')} taxonomy={taxonomy as never} canCheck={false} starting={false} onCheck={() => {}} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
