/**
 * Prints per-rule precision and recall for each lender against the reviewed seed policies (D-071).
 * Usage: pnpm eval:extraction [--live]
 * By default it scores each lender's latest stored extraction run, with no model calls. With --live it
 * reads each lender's PDF from `.data/sample-pdfs/` again (needs OPENAI_API_KEY and the PDFs).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createDb, createExtractionRunRepo, readLenderSeeds } from '@lender-match/db';
import { extractPdf } from './extract-pdf';
import { formatScores, lenderScore, type LenderScore } from './evaluate-extraction';

const DATA = resolve(import.meta.dirname, '../../../../.data');
const { values } = parseArgs({ options: { live: { type: 'boolean', default: false } } });

/** The PDF a guideline file was taken from, named on its first line ("# Source: X.pdf"). */
const pdfOf = (guidelineFile: string) => readFileSync(`${DATA}/lender_guidelines/${guidelineFile}`, 'utf8').match(/^# Source: (.+?\.pdf)/m)?.[1];

const { db, close } = createDb();
try {
  const runs = createExtractionRunRepo(db);
  const scores: LenderScore[] = [];
  for (const seed of readLenderSeeds()) {
    const { slug, name } = seed.policy.lender;
    let output: unknown;
    if (values.live) {
      const pdf = pdfOf(seed.guidelineFile);
      if (!pdf) throw new Error(`can't find the PDF for ${seed.guidelineFile}; put the lender PDFs in .data/ (see README)`);
      output = (await extractPdf(db, `${DATA}/sample-pdfs/${pdf}`, { lender: name }, console.log)).result.output;
    } else {
      output = (await runs.latestOutputForLender(slug))?.rawOutput;
      if (!output) console.log(`${slug}: no stored extraction run. Upload its PDF in the app, or run with --live.`);
    }
    if (output) scores.push(lenderScore(seed, output));
  }
  console.log(`\nRules extracted vs the reviewed policies (${values.live ? 'fresh extraction' : 'latest stored runs'}):\n`);
  console.log(formatScores(scores));
  console.log('\nExact: same program, field, operator, value, condition and strictness. Close: right program, field and operator.');
} finally {
  await close();
}
