/** Test helpers: generated PDFs, in-memory storage and an in-memory document repo. */
import { randomUUID } from 'node:crypto';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import type { DocumentRepo, StoredDocument } from '../src/documents';
import type { PdfText } from '../src/pdf';
import { assertStorageKey, type Storage } from '../src/storage';

/** A real PDF with one text page per entry (each line drawn separately). */
export async function makePdf(pages: string[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const text of pages) {
    const page = doc.addPage([612, 792]);
    text.split('\n').forEach((line, i) => page.drawText(line, { x: 50, y: 740 - i * 20, size: 12, font }));
  }
  return doc.save();
}

export function memoryStorage(): Storage & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  return {
    files,
    async write(key, bytes) {
      assertStorageKey(key);
      files.set(key, bytes);
    },
    async read(key) {
      const bytes = files.get(key);
      if (!bytes) throw new Error(`no file ${key}`);
      return bytes;
    },
    async exists(key) {
      return files.has(key);
    },
  };
}

export function memoryRepo(): DocumentRepo & { docs: StoredDocument[]; pages: Map<string, PdfText> } {
  const docs: StoredDocument[] = [];
  const pages = new Map<string, PdfText>();
  return {
    docs,
    pages,
    async findById(id) {
      return docs.find((d) => d.id === id) ?? null;
    },
    async findBySha256(sha256) {
      return docs.find((d) => d.sha256 === sha256) ?? null;
    },
    async insert(doc) {
      if (docs.some((d) => d.sha256 === doc.sha256)) return null;
      const stored = { ...doc, id: randomUUID(), pageCount: null };
      docs.push(stored);
      return stored;
    },
    async savePages(id, text) {
      pages.set(id, text);
      const doc = docs.find((d) => d.id === id);
      if (doc) doc.pageCount = text.pageCount;
    },
    async setLender(id, lenderId) {
      const doc = docs.find((d) => d.id === id);
      if (doc) doc.lenderId = lenderId;
    },
    async findPages(id) {
      return pages.get(id)?.pages ?? null;
    },
  };
}
