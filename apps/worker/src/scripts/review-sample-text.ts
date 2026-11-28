/**
 * Stores each sample PDF and extracts its text, then compares every page with the guideline file
 * that names it in its "# Source:" line. Writes the extracted text to .data/extracted/ for a
 * side-by-side read. Usage: pnpm review:text   (needs Postgres; .data/ is local only)
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb, createDocumentRepo } from '@lender-match/db';
import { createLocalStorage, extractDocumentText, storageDirFromEnv, storeDocument } from '@lender-match/ingestion';
import { comparePage, guidelinePages } from './compare-text';

const DATA = fileURLToPath(new URL('../../../../.data/', import.meta.url));
const pct = (n: number) => `${(n * 100).toFixed(0)}%`.padStart(4);

const guidelines = new Map<string, { file: string; text: string }>();
for (const file of await readdir(join(DATA, 'lender_guidelines'))) {
  const text = await readFile(join(DATA, 'lender_guidelines', file), 'utf8');
  const source = text.match(/^# Source: (.+?\.pdf)/m)?.[1];
  if (source) guidelines.set(source, { file, text });
}

const { db, close } = createDb();
const deps = { repo: createDocumentRepo(db), storage: createLocalStorage(storageDirFromEnv()) };
await mkdir(join(DATA, 'extracted'), { recursive: true });
try {
  for (const pdf of (await readdir(join(DATA, 'sample-pdfs'))).filter((f) => f.endsWith('.pdf')).sort()) {
    const bytes = new Uint8Array(await readFile(join(DATA, 'sample-pdfs', pdf)));
    const t0 = performance.now();
    const { document, duplicate } = await storeDocument(deps, { filename: pdf, bytes });
    const text = await extractDocumentText(deps, document.id);
    const ms = (performance.now() - t0).toFixed(0);
    const guide = guidelines.get(pdf);
    console.log(`\n${pdf}  →  ${guide?.file ?? '(no guideline file)'}`);
    console.log(`  ${text.pageCount} page(s), ${(bytes.byteLength / 1024).toFixed(0)} KB, ${ms} ms, ${duplicate ? 'already stored' : 'stored'} as ${document.storagePath.slice(0, 22)}…`);

    const out = text.pages.map((p) => `---- Page ${p.page} ----\n${p.text}`).join('\n\n');
    await writeFile(join(DATA, 'extracted', (guide?.file ?? pdf).replace(/\.(md|pdf)$/, '.extracted.md')), `${out}\n`);
    if (!guide) continue;
    const want = guidelinePages(guide.text);
    for (const p of text.pages) {
      const c = comparePage(p.page, p.text, want.get(p.page) ?? '');
      const miss = c.missing.slice(0, 12).join(' ');
      console.log(`  page ${p.page}: recall ${pct(c.recall)}  precision ${pct(c.precision)}${miss ? `  missing: ${miss}` : ''}`);
    }
  }
} finally {
  await close();
}
