import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { DIFF } from '../../../../test/diff';
import { BeforeAfter, ChangedRules, ChangeSection, RuleChanges } from '../rule-changes';

const shared = { vocab: buildCatalog(FIELDS, TAXONOMY).vocab, programName: (k: string | null) => (k ? `Program ${k}` : null) };

describe('RuleChanges', () => {
  it('lists the rules under a heading with their count and program', () => {
    render(<RuleChanges title="Policy rules removed" rules={DIFF.rules.removed} removed {...shared} />);
    expect(screen.getByRole('heading', { name: 'Policy rules removed 1' })).toBeInTheDocument();
    expect(screen.getByText('Program gone')).toBeInTheDocument();
  });

  it('shows nothing for an empty list', () => {
    const { container } = render(<RuleChanges title="Policy rules added" rules={[]} {...shared} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('ChangedRules', () => {
  it('says what changed, then the rule before and now', () => {
    render(<ChangedRules changes={DIFF.rules.changed} {...shared} />);
    expect(screen.getByText('Changed the limit or list.')).toBeInTheDocument();
    const item = screen.getByRole('listitem');
    expect(within(item).getByText(/at least 660/)).toBeInTheDocument();
    expect(within(item).getByText(/at least 680/)).toBeInTheDocument();
  });
});

describe('BeforeAfter', () => {
  it('labels its content', () => {
    render(<BeforeAfter label="Now">x</BeforeAfter>);
    expect(screen.getByText('Now')).toBeInTheDocument();
  });
});

describe('ChangeSection', () => {
  it('puts a counted heading over its list', () => {
    render(<ChangeSection title="Things" count={2}><li>a</li></ChangeSection>);
    expect(screen.getByRole('heading', { name: 'Things 2' })).toBeInTheDocument();
  });
});
