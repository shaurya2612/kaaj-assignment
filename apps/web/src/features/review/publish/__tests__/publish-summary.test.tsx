import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../../../../test/render';
import { VERSION } from '../../../../../test/version';
import { PublishSummary } from '../publish-summary';

const props = { version: VERSION, checklistOpen: false, onShowChanges: vi.fn(), onToggleChecklist: vi.fn() };

describe('PublishSummary', () => {
  it('says what needs a look before publishing, with where to go', async () => {
    renderApp(<PublishSummary {...props} openClauses={2} changes={{ hasPublished: true, publishedNo: 1, count: 5 }} />);
    expect(screen.getByText('5 changes')).toBeInTheDocument();
    expect(screen.getByText('1 unclear checklist item')).toHaveClass('text-flag');
    expect(screen.getByText('2 rules not reviewed')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Decide on them' })).toHaveAttribute('href', '/lenders/versions/v1?tab=decisions');
    await userEvent.click(screen.getByRole('button', { name: 'Read the changes' }));
    expect(props.onShowChanges).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Show the checklist' }));
    expect(props.onToggleChecklist).toHaveBeenCalled();
  });

  it('puts rules that contradict each other first, linking to the flagged rules', () => {
    const clash = { code: 'contradicts', message: 'No deal can meet both this and “…”.' };
    const version = { ...VERSION, rules: VERSION.rules.map((r, i) => (i < 2 ? { ...r, flags: [clash] } : r)) };
    renderApp(<PublishSummary {...props} version={version} openClauses={0} changes={{ hasPublished: true, publishedNo: 1, count: 1 }} />);
    expect(screen.getByText('2 rules contradict each other')).toHaveClass('text-flag');
    expect(screen.getByRole('link', { name: 'Look at them' })).toHaveAttribute('href', '/lenders/versions/v1?tab=requirements&show=flagged');
  });

  it('marks what’s done, and says a first version is all new', () => {
    const done = { ...VERSION, rules: VERSION.rules.map((r) => ({ ...r, reviewStatus: 'approved' as const })), coreChecklist: [] };
    renderApp(<PublishSummary {...props} version={done} openClauses={0} changes={{ hasPublished: false, publishedNo: null, count: 0 }} />);
    expect(screen.getByText('First version')).toBeInTheDocument();
    expect(screen.getByText(/all 3 policy rules are new/)).toBeInTheDocument();
    expect(screen.getByText('Every rule reviewed')).toBeInTheDocument();
    expect(screen.getByText('No sentences to decide')).toBeInTheDocument();
    expect(screen.queryByText(/contradict/)).not.toBeInTheDocument();
  });
});
