import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ActionButton } from '../action-button';

describe('ActionButton', () => {
  it('names the action, with a count for a bulk action', async () => {
    const onClick = vi.fn();
    render(<ActionButton action="unreject" variant="ghost" disabled={false} onClick={onClick} count={3} />);
    await userEvent.click(screen.getByRole('button', { name: 'Undo reject 3' }));
    expect(onClick).toHaveBeenCalled();
  });
});
