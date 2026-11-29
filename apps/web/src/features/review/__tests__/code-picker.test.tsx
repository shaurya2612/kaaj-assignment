import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CodePicker } from '../code-picker';

const options = [
  { value: 'cannabis', label: 'Cannabis' },
  { value: 'gambling', label: 'Gambling' },
];

describe('CodePicker', () => {
  it('removes a choice', async () => {
    const onChange = vi.fn();
    render(<CodePicker value={['cannabis', 'gambling']} options={options} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove Cannabis' }));
    expect(onChange).toHaveBeenCalledWith(['gambling']);
  });

  it('adds a choice found by searching, offering only ones not chosen', async () => {
    const onChange = vi.fn();
    render(<CodePicker value={['cannabis']} options={options} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.queryByRole('option', { name: 'Cannabis' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByPlaceholderText('Search…'), 'gamb');
    await userEvent.click(screen.getByRole('option', { name: 'Gambling' }));
    expect(onChange).toHaveBeenCalledWith(['cannabis', 'gambling']);
  });
});
