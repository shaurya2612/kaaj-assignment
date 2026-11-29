/** Storage on local disk under one root folder (STORAGE_DIR, default ./storage). */
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertStorageKey, type Storage } from './storage';

const REPO_ROOT = fileURLToPath(new URL('../../../../', import.meta.url));

/** STORAGE_DIR resolved against the repo root, so scripts behave the same from any folder. */
export const storageDirFromEnv = (env = process.env): string => resolve(REPO_ROOT, env.STORAGE_DIR ?? './storage');

export function createLocalStorage(rootDir: string): Storage {
  const pathOf = (key: string) => {
    assertStorageKey(key);
    return join(rootDir, key);
  };
  return {
    async write(key, bytes) {
      const path = pathOf(key);
      await mkdir(dirname(path), { recursive: true });
      // Write then rename, so a reader never sees a half-written file.
      const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
      await writeFile(tmp, bytes);
      await rename(tmp, path);
    },
    async read(key) {
      return new Uint8Array(await readFile(pathOf(key)));
    },
    async exists(key) {
      try {
        return (await stat(pathOf(key))).isFile();
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return false;
        throw err;
      }
    },
  };
}
