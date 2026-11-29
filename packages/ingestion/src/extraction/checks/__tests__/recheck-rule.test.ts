import { describe, expect, it } from 'vitest';
import { policyOf, rule, seedValidationOf, seedVocabulary } from '../../../../test/policies';
import { recheckRule } from '../recheck-rule';
import type { CheckContext } from '../run-checks';

const ctx: CheckContext = { pages: [{ page: 1, text: 'Minimum FICO 720\nMaximum amount $250,000' }], vocabulary: seedVocabulary, optionsOf: () => null, validationOf: seedValidationOf };
const policy = policyOf([
  { ...rule({ operator: 'min', field: 'guarantor.fico', value: 720 }, 'Minimum FICO 720'), flags: [{ code: 'model_note', message: 'n' }, { code: 'reads_differently', message: 'old' }] },
  rule({ operator: 'max', field: 'loan.amount', value: 250000 }, 'Maximum amount $250,000'),
]);

describe('recheckRule', () => {
  it('runs the code checks on the edited rule, keeping model notes and dropping stale flags (D-050)', () => {
    const edited = { ...policy.rules[0]!, value: 700 } as (typeof policy.rules)[0];
    expect(recheckRule(policy, 0, edited, ctx).map((f) => f.code)).toEqual(['model_note', 'number_not_in_quote']);
  });

  it('returns only the kept notes when the edit is clean', () => {
    expect(recheckRule(policy, 0, policy.rules[0]!, ctx)).toEqual([{ code: 'model_note', message: 'n' }]);
  });

  it('checks a new rule against the others, including min-above-max conflicts', () => {
    const added = policyOf([rule({ operator: 'min', field: 'loan.amount', value: 300000 }, 'Maximum amount $250,000')]).rules[0]!;
    expect(recheckRule(policy, policy.rules.length, added, ctx).map((f) => f.code)).toEqual(['number_not_in_quote', 'min_above_max']);
  });
});
