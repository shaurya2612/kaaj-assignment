import { Policy, vocabularyFrom } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import type { ExtractionClient } from '../../run-extraction';
import { applyVerdicts, rulePhrases, verifyRules } from '../verify-rules';

const vocab = vocabularyFrom({ 'guarantor.has_repossessions': { label: 'Repossessions', inputType: 'boolean', unit: null }, 'guarantor.fico': { label: 'Guarantor credit score', inputType: 'number', unit: null } });
const policy = Policy.parse({
  lender: { slug: 'n', name: 'N' },
  programs: [{ key: 'gold', name: 'Gold', rank: 1 }],
  rules: [
    { program: null, operator: 'is_true', field: 'guarantor.has_repossessions', value: null, severity: 'hard', source: { page: 2, quote: 'Repossessions are not desired.' } },
    { program: 'gold', operator: 'min', field: 'guarantor.fico', value: 720, severity: 'hard', source: { page: 1, quote: 'Minimum FICO 720 690 660' } },
  ],
});

describe('rulePhrases', () => {
  it('renders each rule with its program name', () => {
    expect(rulePhrases(policy, vocab)).toEqual(['Required: Repossessions must be Yes', 'Gold — Required: Guarantor credit score at least 720']);
  });
});

describe('verifyRules', () => {
  it('sends quotes and rendered phrases (no PDF) with low effort, and returns the verdicts', async () => {
    const requests: Record<string, unknown>[] = [];
    const client = {
      responses: {
        create: async (req: Record<string, unknown>) => (
          requests.push(req), { output_text: JSON.stringify({ verdicts: [{ index: 0, agrees: false, reason: 'The quote excludes repossessions; the rule requires one.' }, { index: 1, agrees: true, reason: '' }] }) }
        ),
      },
    } as unknown as ExtractionClient;
    const verdicts = await verifyRules(client, 'm', policy, vocab);
    expect(verdicts[0]).toMatchObject({ index: 0, agrees: false });
    expect(JSON.parse(requests[0]!.input as string)).toEqual([
      { index: 0, quote: 'Repossessions are not desired.', rule: 'Required: Repossessions must be Yes' },
      { index: 1, quote: 'Minimum FICO 720 690 660', rule: 'Gold — Required: Guarantor credit score at least 720' },
    ]);
    expect(requests[0]).toMatchObject({ reasoning: { effort: 'low' }, text: { format: { strict: true } } });
  });
});

describe('applyVerdicts', () => {
  it('flags the rules the check disagreed with, and leaves the rest unchanged', () => {
    const checked = applyVerdicts(policy, [{ index: 0, agrees: false, reason: 'Inverted.' }, { index: 1, agrees: true, reason: '' }]);
    expect(checked.rules[0]!.flags).toEqual([{ code: 'reads_differently', message: 'Inverted.' }]);
    expect(checked.rules[1]!.flags).toEqual([]);
  });
});
