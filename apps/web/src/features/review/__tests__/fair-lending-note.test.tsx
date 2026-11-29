import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FairLendingNote } from '../fair-lending-note';

describe('FairLendingNote', () => {
  it('names the concern and says what to do', () => {
    render(<FairLendingNote concern="Excludes people on public assistance." />);
    expect(screen.getByText(/Excludes people on public assistance\. A policy rule or an underwriter check/)).toBeInTheDocument();
    expect(screen.getByText('Possible fair-lending concern.')).toBeInTheDocument();
  });
});
