import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BrandMark } from '../brand-mark';

describe('BrandMark', () => {
  it('draws two overlapping circles with the overlap filled, hidden from screen readers', () => {
    const { container } = render(<BrandMark className="size-8" />);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden');
    expect(svg).toHaveClass('size-8', 'text-primary');
    expect(svg.querySelectorAll('circle')).toHaveLength(2);
    expect(svg.querySelector('path')).toHaveAttribute('fill', 'currentColor');
  });
});
