/**
 * Where uploaded files live (D-021). Local disk for now; an S3 implementation can replace it
 * without touching callers.
 */
export interface Storage {
  write(key: string, bytes: Uint8Array): Promise<void>;
  read(key: string): Promise<Uint8Array>;
  exists(key: string): Promise<boolean>;
}

/** Keys are relative paths of lowercase letters, digits, dashes and dots, e.g. `policies/ab12….pdf`. */
export const STORAGE_KEY = /^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/;

export function assertStorageKey(key: string): void {
  if (!STORAGE_KEY.test(key) || key.split('/').some((part) => part === '..' || part === '.')) {
    throw new Error(`invalid storage key "${key}"`);
  }
}

/** The storage key for a policy PDF: content-addressed, so the same file always has the same key. */
export const policyPdfKey = (sha256: string): string => `policies/${sha256}.pdf`;
