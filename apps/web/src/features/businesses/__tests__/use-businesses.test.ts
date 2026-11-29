import { describe, expect, it } from 'vitest';
import { businessKeys } from '../use-businesses';

describe('businessKeys', () => {
  it('produces stable query keys for businesses, applications, runs, results, and form fields', () => {
    expect(businessKeys.all).toEqual(['businesses']);
    expect(businessKeys.detail('b1')).toEqual(['businesses', 'b1']);
    expect(businessKeys.results('a1')).toEqual(['applications', 'a1', 'results']);
    expect(businessKeys.run('r1')).toEqual(['runs', 'r1']);
    expect(businessKeys.formFields('profile', 'core', false)).toEqual(['form-fields', 'profile', 'core', false]);
  });
});
