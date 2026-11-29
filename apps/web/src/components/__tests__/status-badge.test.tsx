import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusBadge } from '../status-badge';

describe('StatusBadge', () => {
  it('names the status in plain words', () => {
    render(<StatusBadge status="pending_review" />);
    expect(screen.getByText('Ready for review')).toBeInTheDocument();
    render(<StatusBadge status="failed" />);
    expect(screen.getByText('Didn’t finish')).toBeInTheDocument();
  });
});
