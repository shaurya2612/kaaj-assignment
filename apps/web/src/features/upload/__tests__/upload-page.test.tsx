import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { UploadPage } from '../upload-page';

describe('UploadPage', () => {
  it('explains the page and shows the form and recent uploads', async () => {
    stubApi({ 'GET /lenders': [], 'GET /documents': [] });
    renderApp(<UploadPage />);
    expect(screen.getByRole('heading', { name: 'Add a lender policy' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload policy' })).toBeInTheDocument();
    expect(await screen.findByText(/Nothing uploaded yet/)).toBeInTheDocument();
  });
});
