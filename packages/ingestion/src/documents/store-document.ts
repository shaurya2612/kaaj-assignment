/**
 * Saving an uploaded PDF, and extracting its text later. Uploads are content-addressed by sha256:
 * the same file uploaded twice returns the first document instead of storing a second copy.
 */
import { extractPdfText, InvalidPdfError, looksLikePdf, sha256Hex, type PdfText } from '../pdf';
import { policyPdfKey, type Storage } from '../storage';
import type { DocumentRepo, StoredDocument } from './document-repo';

export type DocumentDeps = { repo: DocumentRepo; storage: Storage };
export type Upload = { filename: string; bytes: Uint8Array; lenderId?: string | null };
export type StoreResult = { document: StoredDocument; duplicate: boolean };

export async function storeDocument({ repo, storage }: DocumentDeps, upload: Upload): Promise<StoreResult> {
  if (!looksLikePdf(upload.bytes)) throw new InvalidPdfError(`${upload.filename} is not a PDF file`);
  const sha256 = sha256Hex(upload.bytes);

  const existing = await repo.findBySha256(sha256);
  if (existing) return { document: existing, duplicate: true };

  // Content-addressed, so writing the same file twice is harmless.
  const storagePath = policyPdfKey(sha256);
  await storage.write(storagePath, upload.bytes);

  const inserted = await repo.insert({
    lenderId: upload.lenderId ?? null,
    filename: upload.filename,
    sha256,
    storagePath,
    sizeBytes: upload.bytes.byteLength,
  });
  if (inserted) return { document: inserted, duplicate: false };

  // Lost a race with an identical upload: return the one that won.
  const winner = await repo.findBySha256(sha256);
  if (!winner) throw new Error(`document ${sha256} vanished after a duplicate insert`);
  return { document: winner, duplicate: true };
}

/** Reads a stored document's PDF, extracts per-page text and saves it. Safe to re-run. */
export async function extractDocumentText({ repo, storage }: DocumentDeps, documentId: string): Promise<PdfText> {
  const document = await repo.findById(documentId);
  if (!document) throw new Error(`document ${documentId} not found`);
  const text = await extractPdfText(await storage.read(document.storagePath));
  await repo.savePages(documentId, text);
  return text;
}
