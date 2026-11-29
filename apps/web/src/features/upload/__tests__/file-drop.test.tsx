import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FileDrop, formatBytes } from '../file-drop';

const pdf = new File(['%PDF-1.7'], 'guide.pdf', { type: 'application/pdf' });

describe('FileDrop', () => {
  it('takes a dropped PDF', () => {
    const onChange = vi.fn();
    render(<FileDrop file={null} onChange={onChange} />);
    fireEvent.drop(screen.getByRole('button', { name: /Drop the PDF here/ }), { dataTransfer: { files: [pdf] } });
    expect(onChange).toHaveBeenCalledWith(pdf);
  });

  it('refuses a file that is not a PDF, saying what to do', () => {
    const onChange = vi.fn();
    render(<FileDrop file={null} onChange={onChange} />);
    fireEvent.drop(screen.getByRole('button', { name: /Drop the PDF here/ }), { dataTransfer: { files: [new File(['x'], 'notes.docx')] } });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(/notes.docx isn’t a PDF/)).toBeInTheDocument();
  });

  it('shows the chosen file and can remove it', async () => {
    const onChange = vi.fn();
    render(<FileDrop file={pdf} onChange={onChange} />);
    expect(screen.getByText('guide.pdf')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove guide.pdf' }));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});

describe('formatBytes', () => {
  it('reads as KB or MB', () => {
    expect([formatBytes(300), formatBytes(48_000), formatBytes(3_500_000)]).toEqual(['1 KB', '47 KB', '3.3 MB']);
  });
});
