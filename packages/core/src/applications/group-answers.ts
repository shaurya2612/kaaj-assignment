/** Groups flat field-key answers into API groups. */
import type { FieldDefinition } from '../fields/field-definition';
import type { GroupedAnswers } from './models';

const GROUP_FOR_PREFIX: Record<string, keyof Omit<GroupedAnswers, 'extended'>> = {
  business: 'business',
  guarantor: 'guarantor',
  credit: 'credit',
  loan: 'loan',
  deal: 'loan',
  equipment: 'equipment',
};

/** Groups flat `field_values` answers into `{ business, guarantor, credit, loan, equipment, extended }`. */
export function groupAnswers(
  answers: Readonly<Record<string, unknown>>,
  catalog: readonly Pick<FieldDefinition, 'key' | 'tier'>[],
): GroupedAnswers {
  const tierOf = new Map(catalog.map((f) => [f.key, f.tier]));
  const grouped: GroupedAnswers = {
    business: {},
    guarantor: {},
    credit: {},
    loan: {},
    equipment: {},
    extended: {},
  };
  for (const [key, value] of Object.entries(answers)) {
    if (value === undefined || value === null) continue;
    const dot = key.indexOf('.');
    const prefix = dot > 0 ? key.slice(0, dot) : '';
    const subKey = dot > 0 ? key.slice(dot + 1) : key;
    const target = tierOf.get(key) === 'extended' ? undefined : GROUP_FOR_PREFIX[prefix];
    if (target) grouped[target][subKey] = value;
    else grouped.extended[key] = value;
  }
  return grouped;
}
