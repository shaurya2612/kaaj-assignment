import { FieldDefinition } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { fieldRow } from '../field-row';

describe('fieldRow', () => {
  it('maps a field definition to a row with its normalised label (D-037)', () => {
    const f = FieldDefinition.parse({ key: 'guarantor.fico', label: '  Guarantor FICO ', question: 'FICO?', inputType: 'number', tier: 'core', scope: 'profile', validation: { min: 300, max: 850 } });
    expect(fieldRow(f)).toMatchObject({ key: 'guarantor.fico', label: '  Guarantor FICO ', labelNormalized: 'guarantor fico', validation: { min: 300, max: 850 }, enrichableFrom: [] });
  });
});
