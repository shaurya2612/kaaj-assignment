import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { seedValidationOf, seedVocabulary } from '../../../test/policies';
import { prepareDraft, type DraftContext } from '../prepare-draft';

const example = () => JSON.parse(readFileSync(new URL('../prompt/example-output.json', import.meta.url), 'utf8'));
const pageText = readFileSync(new URL('../prompt/example-page.md', import.meta.url), 'utf8');
const pages = pageText.split(/---- Page \d+ ----\n/).filter(Boolean).map((text, i) => ({ page: i + 1, text }));
const ctx: DraftContext = {
  pages,
  vocabulary: seedVocabulary,
  optionsOf: () => null,
  validationOf: seedValidationOf,
  checklist: { coreFields: ['guarantor.fico', 'loan.amount', 'business.state'], derivedFrom: {} },
};

describe('prepareDraft', () => {
  it('builds the checked draft from the model output: checklist, check flags, and no flags on a faithful example', () => {
    const { policy, issues } = prepareDraft(example(), ctx);
    expect(issues).toEqual([]);
    expect(policy!.coreChecklist.map((c) => [c.field, c.status])).toEqual([
      ['guarantor.fico', 'covered'],
      ['loan.amount', 'covered'],
      ['business.state', 'covered'],
    ]);
    const codeFlags = policy!.rules.flatMap((r) => r.flags.map((f) => f.code)).filter((c) => !c.startsWith('model_'));
    expect(codeFlags).toEqual([]);
  });

  it('parks rules on unknown fields and keeps them out of the rules', () => {
    const raw = example();
    raw.rules[0].field = 'guarantor.made_up';
    const { policy } = prepareDraft(raw, ctx);
    expect(policy!.rules).toHaveLength(raw.rules.length - 1);
    expect(policy!.unmapped.at(-1)).toMatchObject({ kind: 'field', term: 'guarantor.made_up' });
  });

  it('returns the schema issues when the output is not a policy', () => {
    const raw = example();
    raw.programs[0].key = 'Not A Key';
    const result = prepareDraft(raw, ctx);
    expect(result.policy).toBeNull();
    expect(result.issues[0]).toContain('programs.0.key');
  });
});
