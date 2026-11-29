import { describe, expect, it } from 'vitest';
import { protectedTermIn } from '../protected-terms';

const field = (key: string, label: string, question = `${label}?`) => ({ key, label, question });

describe('protectedTermIn', () => {
  it('catches questions about protected characteristics (D-039)', () => {
    expect(protectedTermIn(field('guarantor.is_married', 'Married'))).toBe('marital status');
    expect(protectedTermIn(field('guarantor.working_spouse', 'Working spouse'))).toBe('marital status');
    expect(protectedTermIn(field('guarantor.receives_aid', 'Aid', 'Does the guarantor receive public assistance?'))).toBe('receipt of public assistance');
    expect(protectedTermIn(field('guarantor.religion', 'Religion'))).toBe('religion');
    expect(protectedTermIn(field('guarantor.dob', 'Date of birth'))).toBe('age');
    expect(protectedTermIn(field('guarantor.gender', 'Gender'))).toBe('sex');
  });

  it('allows neutral questions, citizenship and equipment age', () => {
    expect(protectedTermIn(field('guarantor.other_income', 'Other income', 'Does the guarantor have another source of income?'))).toBeNull();
    expect(protectedTermIn(field('guarantor.is_us_citizen', 'US citizen'))).toBeNull();
    expect(protectedTermIn(field('equipment.age_years', 'Equipment age'))).toBeNull();
    expect(protectedTermIn(field('loan.average_balance', 'Average balance'))).toBeNull();
  });
});
