import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { contradicts, FlagList, hasProblem, needsLook, ReviewBadge, STATUS_LABEL } from '../rule-parts';

const catalog = buildCatalog(FIELDS, TAXONOMY);

describe('ReviewBadge', () => {
  it('says the review status in words', () => {
    render(<ReviewBadge status="pending" />);
    expect(screen.getByText('Not reviewed')).toBeInTheDocument();
  });

  it('explains what a status means on hover or focus', async () => {
    render(<ReviewBadge status="edited" />);
    await userEvent.tab();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('A reviewer changed it after it was read from the policy');
  });

  it('marks a rule the reviewer added', () => {
    render(<ReviewBadge status="added" />);
    expect(screen.getByText('Added by you')).toBeInTheDocument();
  });
});

describe('FlagList', () => {
  it('lists problems before the reader’s notes, with technical detail folded away', () => {
    render(
      <FlagList
        catalog={catalog}
        flags={[
          { code: 'model_note', message: 'A note.' },
          { code: 'operator_mismatch', message: '"max" needs a number field, but guarantor.has_judgments is boolean.' },
        ]}
      />,
    );
    const titles = screen.getAllByRole('listitem').map((li) => li.querySelector('p')!.textContent);
    expect(titles).toEqual(['This kind of check doesn’t suit the answer', 'Note from the reading']);
    expect(screen.getByText(/needs a number field/)).not.toBeVisible();
  });

  it('shows nothing without flags', () => {
    const { container } = render(<FlagList flags={[]} catalog={catalog} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('STATUS_LABEL', () => {
  it('names each review status in words', () => {
    expect(STATUS_LABEL).toEqual({ pending: 'Not reviewed', approved: 'Approved', edited: 'Edited', rejected: 'Rejected' });
  });
});

describe('hasProblem', () => {
  it('counts check flags but not notes', () => {
    expect(hasProblem([{ code: 'model_note', message: 'x' }])).toBe(false);
    expect(hasProblem([{ code: 'quote_not_found', message: 'x' }])).toBe(true);
  });
});

describe('needsLook', () => {
  it('counts a flagged requirement only until it has been reviewed', () => {
    const flags = [{ code: 'reads_differently', message: 'x' }];
    expect(needsLook({ flags, reviewStatus: 'pending' })).toBe(true);
    expect(needsLook({ flags, reviewStatus: 'approved' })).toBe(false);
    expect(needsLook({ flags: [], reviewStatus: 'pending' })).toBe(false);
  });

  it('keeps a contradiction to look at even once approved, until the rule is rejected', () => {
    const flags = [{ code: 'contradicts', message: 'No deal can meet both this and “…”.' }];
    expect(needsLook({ flags, reviewStatus: 'approved' })).toBe(true);
    expect(needsLook({ flags, reviewStatus: 'edited' })).toBe(true);
    expect(needsLook({ flags, reviewStatus: 'rejected' })).toBe(false);
  });
});

describe('contradicts', () => {
  it('spots the contradiction flag', () => {
    expect(contradicts({ flags: [{ code: 'contradicts', message: '' }] })).toBe(true);
    expect(contradicts({ flags: [{ code: 'out_of_range', message: '' }] })).toBe(false);
  });
});
