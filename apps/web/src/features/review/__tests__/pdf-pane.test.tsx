import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PageLink, PdfPageProvider, PdfPane, Quote, RuleSource } from '../pdf-pane';

describe('PdfPane', () => {
  it('opens the stored PDF at the page in the browser’s viewer', () => {
    render(<PdfPane documentId="d1" page={3} />);
    expect(screen.getByTitle('Lender policy document')).toHaveAttribute('src', '/api/documents/d1/file#page=3&navpanes=0&view=FitH');
  });

  it('explains when there is no document', () => {
    render(<PdfPane documentId={null} page={1} />);
    expect(screen.getByText(/entered by hand/)).toBeInTheDocument();
  });
});

describe('PageLink', () => {
  it('moves the viewer to its page', async () => {
    const showPage = vi.fn();
    render(
      <PdfPageProvider value={{ page: 1, showPage }}>
        <PageLink page={2} />
      </PdfPageProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Show page 2 of the policy' }));
    expect(showPage).toHaveBeenCalledWith(2);
  });
});

describe('Quote', () => {
  it('shows the lender’s words with their page, or says there are none', () => {
    const { rerender } = render(<Quote source={{ page: 4, quote: 'Minimum FICO 700.' }} />);
    expect(screen.getByText('“Minimum FICO 700.”')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show page 4 of the policy' })).toBeInTheDocument();
    rerender(<Quote source={null} />);
    expect(screen.getByText('No quote from the policy.')).toBeInTheDocument();
  });
});

describe('RuleSource', () => {
  it('shows the sentence from the policy, or a reviewer’s note on where the rule comes from (D-059)', () => {
    const { rerender } = render(<RuleSource rule={{ source: { page: 1, quote: 'Minimum FICO 700.' } }} />);
    expect(screen.getByText('Sentence from the policy')).toBeInTheDocument();
    rerender(<RuleSource rule={{ source: null, reviewerSource: 'Lender email, 3 Dec' }} />);
    expect(screen.getByText('Added by a reviewer')).toBeInTheDocument();
    expect(screen.getByText('Lender email, 3 Dec')).toBeInTheDocument();
  });
});
