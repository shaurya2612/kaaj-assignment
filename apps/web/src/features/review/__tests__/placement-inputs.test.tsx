import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { VERSION } from '../../../../test/version';
import { PlacementInputs } from '../placement-inputs';

describe('PlacementInputs', () => {
  it('sets how strict and which program', async () => {
    const onChange = vi.fn();
    render(<PlacementInputs severity="hard" program={null} programs={VERSION.programs} onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Preferred' }));
    expect(onChange).toHaveBeenCalledWith({ severity: 'soft' });
    expect(screen.getByRole('combobox', { name: 'Applies to' })).toHaveTextContent('For every deal');
    await userEvent.click(screen.getByRole('combobox', { name: 'Applies to' }));
    await userEvent.click(screen.getByRole('option', { name: 'New Practice' }));
    expect(onChange).toHaveBeenCalledWith({ program: 'new' });
  });
});
