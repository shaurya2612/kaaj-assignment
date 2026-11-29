/** What document handling needs from the database. Implemented in packages/db; faked in tests. */
import type { PdfText } from '../pdf';

export type StoredDocument = {
  id: string;
  lenderId: string | null;
  filename: string;
  sha256: string;
  storagePath: string;
  sizeBytes: number;
  pageCount: number | null;
};

export type NewDocument = Omit<StoredDocument, 'id' | 'pageCount'>;

export interface DocumentRepo {
  findById(id: string): Promise<StoredDocument | null>;
  findBySha256(sha256: string): Promise<StoredDocument | null>;
  /** Returns null if a document with the same sha256 already exists (a concurrent upload won). */
  insert(doc: NewDocument): Promise<StoredDocument | null>;
  savePages(id: string, text: PdfText): Promise<void>;
  /** The page text saved by text extraction, or null before it has run. */
  findPages(id: string): Promise<PdfText['pages'] | null>;
  /** Files a document under a lender. */
  setLender(id: string, lenderId: string): Promise<void>;
}
