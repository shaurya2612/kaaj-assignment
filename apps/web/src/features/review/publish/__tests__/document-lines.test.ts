import { describe, expect, it } from 'vitest';
import { DIFF, PUBLISHED } from '../../../../../test/diff';
import { VERSION } from '../../../../../test/version';
import { changesIn, documentSections } from '../document-lines';

const summary = (sections: ReturnType<typeof documentSections>) =>
  sections.map((s) => ({
    title: s.title,
    programChange: s.programChange,
    lines: s.lines.map((l) => (l.kind === 'changed' ? `changed ${l.before.value}→${l.after.value}` : `${l.kind} ${l.rule.field}`)),
  }));

describe('documentSections', () => {
  it('writes the whole draft out section by section, marking what was added, changed and removed', () => {
    const sections = documentSections(DIFF, VERSION.rules, VERSION.programs, PUBLISHED.programs);
    expect(summary(sections)).toEqual([
      { title: 'For every deal', programChange: null, lines: ['added loan.amount', 'same business.state'] },
      { title: 'Established Practice', programChange: 'changed', lines: ['changed 660→680'] },
      { title: 'New Practice', programChange: 'added', lines: [] },
      // Removed rules go under their program by name, even when its key changed; a dropped program keeps its heading.
      { title: 'Startup', programChange: 'removed', lines: ['removed business.state'] },
    ]);
    expect(sections[1]!.programFields).toEqual(['rateNote']);
    expect(new Set(sections.map((s) => s.id)).size).toBe(sections.length);
  });

  it('with nothing to compare with, gives every rule as unchanged and every program, even an empty one', () => {
    const sections = documentSections(null, VERSION.rules, VERSION.programs);
    expect(summary(sections).map((s) => [s.title, s.lines.length])).toEqual([
      ['For every deal', 2],
      ['Established Practice', 1],
      ['New Practice', 0],
    ]);
    expect(sections.flatMap((s) => s.lines.map((l) => l.kind)).every((k) => k === 'same')).toBe(true);
  });
});

describe('changesIn', () => {
  it('counts changed lines plus a change to the program itself', () => {
    const sections = documentSections(DIFF, VERSION.rules, VERSION.programs, PUBLISHED.programs);
    expect(sections.map(changesIn)).toEqual([1, 2, 1, 2]);
  });
});
