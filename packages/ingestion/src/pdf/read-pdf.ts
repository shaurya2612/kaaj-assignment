/** Checks that bytes are a PDF, hashes them, and pulls out the text of each page. */
import { createHash } from 'node:crypto';
import { extractText, getDocumentProxy } from 'unpdf';

/** The file isn't a PDF, or can't be read. Retrying won't help. */
export class InvalidPdfError extends Error {
  override name = 'InvalidPdfError';
}

export type PageText = { page: number; text: string };
export type PdfText = { pageCount: number; pages: PageText[] };

export const sha256Hex = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

/** True when the file starts with the PDF signature `%PDF-`. */
export function looksLikePdf(bytes: Uint8Array): boolean {
  return Buffer.from(bytes.subarray(0, 5)).toString('latin1') === '%PDF-';
}

/**
 * Text of each page, numbered from 1, with runs of spaces and tabs collapsed and lines trimmed.
 * Layout (columns, tables) is not reconstructed: the LLM reads the PDF file itself, and this text
 * is for checking quotes and showing pages.
 */
export async function extractPdfText(bytes: Uint8Array): Promise<PdfText> {
  if (!looksLikePdf(bytes)) throw new InvalidPdfError('not a PDF file');
  let result: { totalPages: number; text: string[] };
  try {
    // pdf.js takes ownership of the buffer, so give it a copy. Verbosity 0 hides font-hinting warnings.
    const pdf = await getDocumentProxy(new Uint8Array(bytes), { verbosity: 0 });
    result = await extractText(pdf, { mergePages: false });
  } catch (err) {
    throw new InvalidPdfError(`could not read PDF: ${(err as Error).message}`, { cause: err });
  }
  const pages = result.text.map((text, i) => ({ page: i + 1, text: tidy(text) }));
  return { pageCount: result.totalPages, pages };
}

const tidy = (text: string): string =>
  text
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line, i, lines) => line !== '' || (i > 0 && lines[i - 1] !== ''))
    .join('\n')
    .trim();
