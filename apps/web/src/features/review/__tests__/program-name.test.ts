import { describe, expect, it } from 'vitest';
import { VERSION } from '../../../../test/version';
import { programNameProblem } from '../program-name';

const [newPractice, established] = VERSION.programs as [typeof VERSION.programs[0], typeof VERSION.programs[0]];

describe('programNameProblem', () => {
  it('needs a name that no other program in the policy has (D-070)', () => {
    expect(programNameProblem('  ', newPractice, VERSION.programs)).toBe('Give the program a name.');
    expect(programNameProblem('established  PRACTICE', newPractice, VERSION.programs)).toBe('Another program already has this name.');
    expect(programNameProblem('Start-up Practice', newPractice, VERSION.programs)).toBeNull();
    expect(programNameProblem(established.name, established, VERSION.programs)).toBeNull();
  });
});
