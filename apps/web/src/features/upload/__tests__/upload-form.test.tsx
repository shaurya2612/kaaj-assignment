import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { LENDERS } from '../../../../test/lenders';
import { UploadForm } from '../upload-form';

const pdf = new File(['%PDF-1.7'], 'guide.pdf', { type: 'application/pdf' });
const drop = () => fireEvent.drop(screen.getByRole('button', { name: /Drop the PDF here/ }), { dataTransfer: { files: [pdf] } });

describe('UploadForm', () => {
  it('needs a file, then uploads it and opens its status page', async () => {
    stubApi({ 'GET /lenders': [], 'POST /documents': { documentId: 'd1', extractionRunId: 'r1', duplicateDocument: false } });
    renderApp(<UploadForm />);
    expect(screen.getByRole('button', { name: 'Upload policy' })).toBeDisabled();
    expect(screen.getByText(/the name printed in the document is used/)).toBeInTheDocument();
    drop();
    await userEvent.click(screen.getByRole('button', { name: 'Upload policy' }));
    expect(await screen.findByText('other page')).toBeInTheDocument();
  });

  it('explains a refused upload in plain words', async () => {
    stubApi({
      'GET /lenders': [],
      'POST /documents': new Response(JSON.stringify({ error: { code: 'lender_mismatch', message: 'uuid…' } }), { status: 409 }),
    });
    renderApp(<UploadForm />);
    drop();
    await userEvent.click(screen.getByRole('button', { name: 'Upload policy' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already uploaded for a different lender');
  });

  it('pre-selects the lender when opened with ?lender=<id>', async () => {
    stubApi({ 'GET /lenders': LENDERS });
    renderApp(<UploadForm />, { path: '/lenders/upload', route: `/lenders/upload?lender=${LENDERS[0]!.id}` });
    expect(await screen.findByText(new RegExp(`An update to ${LENDERS[0]!.name}`))).toBeInTheDocument();
  });
});
