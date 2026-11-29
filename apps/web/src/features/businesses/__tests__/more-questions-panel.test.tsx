import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { renderApp } from '../../../../test/render';
import { MoreQuestionsPanel } from '../more-questions-panel';

const q = (n: number) => ({ field: field(`guarantor.q${n}`, `Question ${n}`, 'number', { question: `Question ${n}?` }), note: 'Checked by 1 lender' });

describe('MoreQuestionsPanel', () => {
  it('shows the first few questions and the rest on request', async () => {
    renderApp(<MoreQuestionsPanel description="Most useful first." questions={[1, 2, 3, 4, 5, 6].map(q)} saved={{}} saving={false} submitLabel="Save" onSubmit={() => {}} />);
    expect(screen.getByText('Answer more questions')).toBeInTheDocument();
    expect(screen.getByText('Question 4?')).toBeInTheDocument();
    expect(screen.queryByText('Question 5?')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show 2 more questions' }));
    expect(screen.getByText('Question 6?')).toBeInTheDocument();
  });

  it('renders nothing when there is nothing more to ask', () => {
    const { container } = renderApp(<MoreQuestionsPanel description="" questions={[]} saved={{}} saving={false} submitLabel="Save" onSubmit={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
