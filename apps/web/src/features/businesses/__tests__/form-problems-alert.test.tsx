import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FormProblemsAlert } from '../form-problems-alert';

describe('FormProblemsAlert', () => {
  it('counts the answers needing attention, and shows nothing when there are none', () => {
    const { rerender, container } = render(<FormProblemsAlert count={0} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<FormProblemsAlert count={2} />);
    expect(screen.getByText('2 answers need attention')).toBeInTheDocument();
    expect(screen.getByText(/Nothing has been saved yet/)).toBeInTheDocument();
  });
});
