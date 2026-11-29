import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { NewBusinessPage } from '../new-business-page';

describe('NewBusinessPage', () => {
  it('loads core profile questions and submits a new business', async () => {
    const calls = stubApi({
      'GET /form-fields?scope=profile&tier=core': [
        {
          key: 'guarantor.fico',
          label: 'FICO',
          question: 'What is the guarantor credit score?',
          helpText: null,
          inputType: 'number',
          unit: null,
          optionsSource: null,
          options: null,
          validation: { min: 300, max: 850, integer: true },
          tier: 'core',
          scope: 'profile',
          enrichableFrom: [],
          derivedFrom: null,
          askWhen: null,
          createdFromDocumentId: null,
        },
      ],
      'GET /taxonomy': { industries: [], equipmentTypes: [] },
      'POST /businesses': { id: 'b1', name: 'Rivera Excavation', answers: { 'guarantor.fico': 720 }, applications: [] },
    });

    renderApp(<NewBusinessPage />, { path: '/businesses/new', route: '/businesses/new' });
    fireEvent.change(await screen.findByLabelText('Business name'), { target: { value: 'Rivera Excavation' } });
    fireEvent.change(await screen.findByLabelText('What is the guarantor credit score?'), { target: { value: '720' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save business' }));

    expect(await screen.findByText('other page')).toBeInTheDocument();
    expect(calls.some((c) => c.url === '/api/businesses' && c.init?.method === 'POST')).toBe(true);
  });
});
