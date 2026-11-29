import { describe, expect, it } from 'vitest';
import { makePdf } from '../../../test/helpers';
import { extractPdfText, InvalidPdfError, looksLikePdf, sha256Hex } from '../read-pdf';

describe('sha256Hex', () => {
  it('hashes bytes to lowercase hex', () => {
    expect(sha256Hex(new TextEncoder().encode('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('looksLikePdf', () => {
  it('checks the %PDF- signature', () => {
    expect(looksLikePdf(new TextEncoder().encode('%PDF-1.7\n...'))).toBe(true);
    expect(looksLikePdf(new TextEncoder().encode('PK\u0003\u0004'))).toBe(false);
    expect(looksLikePdf(new Uint8Array())).toBe(false);
  });
});

describe('extractPdfText', () => {
  it('returns the text of each page, numbered from 1', async () => {
    const pdf = await makePdf(['Tier 1   FICO 725\nTIB 3', 'Restrictions\nOTR']);
    const text = await extractPdfText(pdf);
    expect(text.pageCount).toBe(2);
    expect(text.pages.map((p) => p.page)).toEqual([1, 2]);
    expect(text.pages[0]!.text).toContain('Tier 1 FICO 725');
    expect(text.pages[0]!.text).toContain('TIB 3');
    expect(text.pages[1]!.text).toContain('OTR');
  });

  it('does not consume the caller\'s buffer', async () => {
    const pdf = await makePdf(['hello']);
    await extractPdfText(pdf);
    expect(pdf.byteLength).toBeGreaterThan(0);
    expect((await extractPdfText(pdf)).pages[0]!.text).toBe('hello');
  });

  it('rejects files that are not PDFs', async () => {
    await expect(extractPdfText(new TextEncoder().encode('just text'))).rejects.toThrow(InvalidPdfError);
  });

  it('rejects broken PDFs with InvalidPdfError', async () => {
    await expect(extractPdfText(new TextEncoder().encode('%PDF-1.7\ngarbage'))).rejects.toThrow(InvalidPdfError);
  });
});
