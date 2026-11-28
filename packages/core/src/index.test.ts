import { describe, expect, it } from 'vitest';
import { PACKAGE_NAME } from './index';

// Placeholder so the test pipeline is wired up end to end; replaced by real schema tests in step 3.
describe('core package', () => {
  it('loads', () => {
    expect(PACKAGE_NAME).toBe('@lender-match/core');
  });
});
