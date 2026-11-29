import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PipelineTrack } from '../pipeline-track';

describe('PipelineTrack', () => {
  it('marks finished stages done and the current one in progress', () => {
    render(<PipelineTrack run={{ status: 'validating', startedAt: 'x', error: null }} />);
    expect(screen.getByText(/Reading the policy/)).toHaveTextContent('(done)');
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Double-checking');
    expect(screen.getByText(/Ready for review/)).toHaveTextContent('(not started)');
  });

  it('shows where a run stopped', () => {
    render(<PipelineTrack run={{ status: 'failed', startedAt: 'x', error: 'llm-extract: timed out' }} />);
    expect(screen.getByText(/Reading the policy/)).toHaveTextContent('(stopped here)');
    expect(screen.getByText('Stopped here')).toBeInTheDocument();
  });
});
