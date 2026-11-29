import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BackToTop, SHOW_AFTER_PX } from '../back-to-top';

const scrollTo = (y: number) => act(() => {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
  fireEvent.scroll(window);
});

describe('BackToTop', () => {
  afterEach(() => scrollTo(0));

  it('appears once the page is scrolled down, and takes the reader back up', async () => {
    const spy = vi.fn();
    window.scrollTo = spy as typeof window.scrollTo;
    render(<BackToTop />);
    expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument();
    scrollTo(SHOW_AFTER_PX + 1);
    await userEvent.click(screen.getByRole('button', { name: 'Back to top' }));
    expect(spy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    scrollTo(10);
    expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument();
  });
});
