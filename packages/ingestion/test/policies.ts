/** Test helpers for the extraction checks: small policies, the seed field catalog, and fixture answer keys. */
import { readFileSync } from 'node:fs';
import { Policy, type FieldInfo, type FieldValidation, type InputType, type PolicyInput, type RenderVocabulary } from '@lender-match/core';
import { toPolicy } from '../src/extraction/to-policy';
import { extractPdfText } from '../src/pdf';

type RuleInput = PolicyInput['rules'][number];

/** A lender-wide hard rule quoting `quote` on page 1, with any overrides. */
export const rule = (overrides: Partial<RuleInput> & Pick<RuleInput, 'operator'>, quote = 'quote'): RuleInput =>
  ({ program: null, field: null, value: null, severity: 'hard', source: { page: 1, quote }, ...overrides }) as RuleInput;

export const policyOf = (rules: RuleInput[], extra: Partial<PolicyInput> = {}): Policy =>
  Policy.parse({ lender: { slug: 'x', name: 'X' }, programs: [], rules, ...extra });

type SeedField = { key: string; label: string; inputType: InputType; unit?: string | null; validation?: FieldValidation | null };
const seedFields: SeedField[] = JSON.parse(readFileSync(new URL('../../db/seed-data/field-definitions.json', import.meta.url), 'utf8'));
const byKey = new Map(seedFields.map((f) => [f.key, f]));

/** The seed catalog's fields as the checks see them; code labels are not needed. */
export const seedVocabulary: RenderVocabulary = {
  field: (key) => {
    const f = byKey.get(key);
    return f ? ({ label: f.label, inputType: f.inputType, unit: f.unit ?? null } satisfies FieldInfo) : undefined;
  },
  codeLabel: () => undefined,
};
export const seedValidationOf = (key: string): FieldValidation | null => byKey.get(key)?.validation ?? null;

export const FIXTURES = ['northwind', 'harbor-point', 'cedar-medical'] as const;
const fixture = (name: string, file: string) => new URL(`./fixtures/${name}/${file}`, import.meta.url);

/** A fixture's answer key as a Policy, and the text of its PDF's pages. */
export async function loadFixture(name: (typeof FIXTURES)[number]) {
  const { policy, issues } = toPolicy(JSON.parse(readFileSync(fixture(name, 'expected.json'), 'utf8')));
  if (!policy) throw new Error(`${name} answer key: ${issues.join('; ')}`);
  const { pages } = await extractPdfText(readFileSync(fixture(name, 'policy.pdf')));
  return { policy, pages };
}
