import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { DIFF } from '../../../../test/diff';
import { ProgramChanges } from '../program-changes';

const vocab = buildCatalog(FIELDS, TAXONOMY).vocab;

describe('ProgramChanges', () => {
  it('lists added programs with who they apply to, and each changed part before and now', () => {
    render(<ProgramChanges diff={DIFF.programs} vocab={vocab} />);
    expect(screen.getByRole('heading', { name: 'Programs added 1' })).toBeInTheDocument();
    expect(screen.getByText('New Practice')).toBeInTheDocument();
    expect(screen.getByText(/^Applies when/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Programs removed/ })).not.toBeInTheDocument();
    expect(screen.getByText('Changed its rate note:')).toBeInTheDocument();
    expect(screen.getByText('Rates from 6.99%.')).toBeInTheDocument();
    expect(screen.getByText('Rates from 7.25%.')).toBeInTheDocument();
  });

  it('says order and conditions in words', () => {
    const before = { ...DIFF.programs.added[0]!, rank: 1, appliesWhen: null };
    const after = { ...before, rank: 2 };
    render(<ProgramChanges diff={{ added: [], removed: [], changed: [{ before, after, changed: ['rank', 'appliesWhen'] }] }} vocab={vocab} />);
    expect(screen.getByText('Tried 1st when several programs fit.')).toBeInTheDocument();
    expect(screen.getByText('Tried 2nd when several programs fit.')).toBeInTheDocument();
    expect(screen.getAllByText('Applies to every application.')).toHaveLength(2);
  });
});
