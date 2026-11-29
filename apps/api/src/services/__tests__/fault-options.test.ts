import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../errors';
import { faultOptions } from '../fault-options';

describe('faultOptions', () => {
  it('passes nulls through when no switch is set, whether or not the setting is on', () => {
    expect(faultOptions(undefined, false)).toEqual({ failOnceLender: null, alwaysFailLender: null });
    expect(faultOptions({}, true)).toEqual({ failOnceLender: null, alwaysFailLender: null });
  });

  it('passes the switches through when ENABLE_FAULT_INJECTION is on', () => {
    expect(faultOptions({ failOnceLender: 'citizens-bank', alwaysFailLender: 'falcon' }, true)).toEqual({
      failOnceLender: 'citizens-bank',
      alwaysFailLender: 'falcon',
    });
  });

  it('refuses a switch when the setting is off, naming the field', () => {
    try {
      faultOptions({ alwaysFailLender: 'falcon' }, false);
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(ValidationError);
      expect((err as ValidationError).fields).toEqual([
        { path: 'body.alwaysFailLender', message: expect.stringContaining('ENABLE_FAULT_INJECTION=1') },
      ]);
    }
  });
});
