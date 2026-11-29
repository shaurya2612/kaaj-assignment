import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDb } from '../client';

describe('createDb', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('explains what to do when DATABASE_URL is missing', () => {
    vi.stubEnv('DATABASE_URL', '');
    expect(() => createDb()).toThrow('DATABASE_URL is not set (see .env.example)');
  });

  it('creates a client without connecting until the first query', async () => {
    const { db, close } = createDb('postgresql://user:pass@localhost:1/none');
    expect(db).toBeDefined();
    await close();
  });
});
