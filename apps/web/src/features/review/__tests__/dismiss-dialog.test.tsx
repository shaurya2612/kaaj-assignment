import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DismissDialog } from '../dismiss-dialog';

describe('DismissDialog', () => {
  it('needs a reason, then sends it trimmed', async () => {
    const onSubmit = vi.fn();
    render(<DismissDialog quote="Call to discuss." saving={false} onClose={() => {}} onSubmit={onSubmit} />);
    expect(screen.getByText('“Call to discuss.”')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark as not needed' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Why doesn’t this need checking?'), '  Covered by FICO. ');
    await userEvent.click(screen.getByRole('button', { name: 'Mark as not needed' }));
    expect(onSubmit).toHaveBeenCalledWith('Covered by FICO.');
  });
});
