import { describe, expect, it } from 'vitest';
import { makePdf, memoryRepo, memoryStorage } from '../../../test/helpers';
import { InvalidPdfError, sha256Hex } from '../../pdf';
import type { DocumentRepo } from '../document-repo';
import { DocumentLenderConflictError, extractDocumentText, storeDocument } from '../store-document';

const setup = () => ({ repo: memoryRepo(), storage: memoryStorage() });

describe('storeDocument', () => {
  it('files a stored PDF uploaded again with a lender under it, and refuses another lender (D-051)', async () => {
    const deps = setup();
    const upload = { filename: 'g.pdf', bytes: await makePdf(['guide']) };
    const { document } = await storeDocument(deps, upload);
    expect((await storeDocument(deps, { ...upload, lenderId: 'acme' })).document.lenderId).toBe('acme');
    expect((await deps.repo.findById(document.id))?.lenderId).toBe('acme');
    expect((await storeDocument(deps, upload)).document.lenderId).toBe('acme');
    await expect(storeDocument(deps, { ...upload, lenderId: 'other' })).rejects.toBeInstanceOf(DocumentLenderConflictError);
  });

  it('stores a new PDF under its sha256 and records it', async () => {
    const deps = setup();
    const bytes = await makePdf(['page one']);
    const { document, duplicate } = await storeDocument(deps, { filename: 'stearns.pdf', bytes });

    const sha256 = sha256Hex(bytes);
    expect(duplicate).toBe(false);
    expect(document).toMatchObject({ filename: 'stearns.pdf', sha256, storagePath: `policies/${sha256}.pdf`, sizeBytes: bytes.byteLength, lenderId: null });
    expect(deps.storage.files.get(document.storagePath)).toBe(bytes);
  });

  it('returns the existing document for a re-upload of the same file, without writing again', async () => {
    const deps = setup();
    const bytes = await makePdf(['page one']);
    const first = await storeDocument(deps, { filename: 'a.pdf', bytes });
    deps.storage.files.clear();

    const second = await storeDocument(deps, { filename: 'renamed.pdf', bytes });
    expect(second).toEqual({ document: first.document, duplicate: true });
    expect(deps.storage.files.size).toBe(0);
    expect(deps.repo.docs).toHaveLength(1);
  });

  it('returns the winner when an identical upload is inserted concurrently', async () => {
    const deps = setup();
    const bytes = await makePdf(['page one']);
    const winner = { id: 'w', lenderId: null, filename: 'w.pdf', sha256: sha256Hex(bytes), storagePath: 'x', sizeBytes: 1, pageCount: null };
    let lookups = 0;
    const repo: DocumentRepo = {
      ...deps.repo,
      findBySha256: async () => (lookups++ === 0 ? null : winner),
      insert: async () => null,
    };
    expect(await storeDocument({ repo, storage: deps.storage }, { filename: 'a.pdf', bytes })).toEqual({ document: winner, duplicate: true });
  });

  it('rejects files that are not PDFs before storing anything', async () => {
    const deps = setup();
    await expect(storeDocument(deps, { filename: 'notes.txt', bytes: new TextEncoder().encode('hi') })).rejects.toThrow(InvalidPdfError);
    expect(deps.storage.files.size).toBe(0);
  });
});

describe('extractDocumentText', () => {
  it('reads the stored PDF and saves its page text and count', async () => {
    const deps = setup();
    const { document } = await storeDocument(deps, { filename: 'a.pdf', bytes: await makePdf(['one', 'two']) });

    const text = await extractDocumentText(deps, document.id);
    expect(text.pages.map((p) => p.text)).toEqual(['one', 'two']);
    expect(deps.repo.pages.get(document.id)).toEqual(text);
    expect(deps.repo.docs[0]!.pageCount).toBe(2);
  });

  it('fails for an unknown document', async () => {
    await expect(extractDocumentText(setup(), 'missing')).rejects.toThrow(/not found/);
  });
});
