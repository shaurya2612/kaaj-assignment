import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createLocalStorage, storageDirFromEnv } from '../local-storage';

describe('createLocalStorage', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'lender-storage-'));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it('writes, reads and reports files, creating folders as needed', async () => {
    const storage = createLocalStorage(dir);
    expect(await storage.exists('policies/a.pdf')).toBe(false);
    await storage.write('policies/a.pdf', new Uint8Array([1, 2, 3]));
    expect(await storage.exists('policies/a.pdf')).toBe(true);
    expect([...(await storage.read('policies/a.pdf'))]).toEqual([1, 2, 3]);
  });

  it('leaves no temporary files behind', async () => {
    const storage = createLocalStorage(dir);
    await storage.write('policies/a.pdf', new Uint8Array([1]));
    expect(await readdir(join(dir, 'policies'))).toEqual(['a.pdf']);
  });

  it('refuses keys that escape the root', async () => {
    const storage = createLocalStorage(dir);
    await expect(storage.write('../outside.pdf', new Uint8Array())).rejects.toThrow(/invalid storage key/);
    await expect(storage.read('../outside.pdf')).rejects.toThrow(/invalid storage key/);
  });

  it('fails clearly when reading a missing file', async () => {
    await expect(createLocalStorage(dir).read('policies/missing.pdf')).rejects.toThrow(/ENOENT/);
  });
});

describe('storageDirFromEnv', () => {
  it('resolves STORAGE_DIR against the repo root, defaulting to ./storage', () => {
    expect(storageDirFromEnv({})).toMatch(/kaaj-assignment\/storage$|\/storage$/);
    expect(storageDirFromEnv({ STORAGE_DIR: '/tmp/files' })).toBe('/tmp/files');
  });
});
