import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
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

  it('blocks saving with plain messages: a missing name, an unanswered question, a future start date, an impossible score', async () => {
    const calls = stubApi({
      'GET /form-fields?scope=profile&tier=core': [
        field('business.start_date', 'Business start date', 'date', { scope: 'profile', question: 'When did your business start operating?' }),
        field('guarantor.fico', 'Credit score', 'number', { scope: 'profile', question: 'What is the guarantor credit score?', validation: { min: 300, max: 850, integer: true } }),
        field('credit.recent_contract_count', 'Recent contracts', 'number', { scope: 'profile', question: 'How many recent contracts?' }),
      ],
      'GET /taxonomy': { industries: [], equipmentTypes: [] },
    });
    renderApp(<NewBusinessPage />, { path: '/businesses/new', route: '/businesses/new' });
    fireEvent.change(await screen.findByLabelText('When did your business start operating?'), { target: { value: '2999-01-01' } });
    fireEvent.change(screen.getByLabelText('What is the guarantor credit score?'), { target: { value: '900' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save business' }));

    expect(await screen.findByText('4 answers need attention')).toBeInTheDocument();
    expect(screen.getByText('Enter the business’s name.')).toBeInTheDocument();
    expect(screen.getByText('This date can’t be in the future.')).toBeInTheDocument();
    expect(screen.getByText('Enter a number from 300 to 850.')).toBeInTheDocument();
    expect(screen.getByText('Answer this question.')).toBeInTheDocument();
    expect(calls.some((c) => c.init?.method === 'POST')).toBe(false);
  });
});
