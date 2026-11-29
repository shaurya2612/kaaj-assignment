import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { isRunOpen, RunStatusBanner } from '../run-status-banner';

const run = (status: string, error: string | null = null) => ({ status: status as never, totalLenders: 5, completedLenders: 2, error });

describe('RunStatusBanner', () => {
  it('shows progress, and whether earlier results are on screen meanwhile', () => {
    const { rerender } = render(<RunStatusBanner run={run('evaluating')} hasResults />);
    expect(screen.getByText('Checking 5 lenders… 2 done')).toBeInTheDocument();
    expect(screen.getByText(/from the last finished check/)).toBeInTheDocument();
    rerender(<RunStatusBanner run={run('queued')} hasResults={false} />);
    expect(screen.getByText('Results appear here when every lender has been checked.')).toBeInTheDocument();
  });

  it('explains a failed check in plain words, and shows nothing once a check is done', () => {
    const { rerender, container } = render(<RunStatusBanner run={run('failed', 'Equipment year is missing. Add it and check again.')} hasResults={false} />);
    expect(screen.getByText('Couldn’t finish checking lenders')).toBeInTheDocument();
    expect(screen.getByText('Equipment year is missing. Add it and check again.')).toBeInTheDocument();
    rerender(<RunStatusBanner run={run('completed')} hasResults />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('isRunOpen', () => {
  it('is true only for a check that has not finished', () => {
    expect(['queued', 'validating', 'evaluating'].map((s) => isRunOpen({ status: s as never }))).toEqual([true, true, true]);
    expect(['completed', 'failed', 'cancelled'].map((s) => isRunOpen({ status: s as never }))).toEqual([false, false, false]);
    expect(isRunOpen(null)).toBe(false);
  });
});
