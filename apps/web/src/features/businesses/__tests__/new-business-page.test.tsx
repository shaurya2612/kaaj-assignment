import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../../../test/render';
import { NewBusinessPage } from '../new-business-page';

describe('NewBusinessPage', () => {
  it('shows the placeholder form page and links back to the business list', () => {
    renderApp(<NewBusinessPage />);
    expect(screen.getByRole('heading', { name: 'Add a business' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All businesses' })).toHaveAttribute('href', '/businesses');
    expect(screen.getByRole('link', { name: 'Back to businesses' })).toHaveAttribute('href', '/businesses');
  });
});
