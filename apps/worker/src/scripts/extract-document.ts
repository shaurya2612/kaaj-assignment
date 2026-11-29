/**
 * Runs one extraction end to end, outside Hatchet: store the PDF, extract page text, refresh vectors,
 * run the model with database-backed lookup tools, save the result, and score it if an answer key is
 * given. Usage: pnpm extract <file.pdf> [--expected answer.json] [--lender "Name"] [--effort low|medium|high] [--model id]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createDb, loadCatalogContext } from '@lender-match/db';
import { toPolicy } from '@lender-match/ingestion';
import { checkAndPrint } from './check-extraction';
import { extractPdf } from './extract-pdf';
import { printScore } from './print-score';

const { positionals, values } = parseArgs({ allowPositionals: true, options: { expected: { type: 'string' }, lender: { type: 'string' }, effort: { type: 'string' }, model: { type: 'string' } } });
const file = resolve(process.env.INIT_CWD ?? process.cwd(), positionals[0] ?? '');
const { db, close } = createDb();
try {
  const { result, pages, client } = await extractPdf(
    db,
    file,
    { lender: values.lender ?? null, effort: values.effort as 'low' | 'medium' | 'high' | undefined, model: values.model },
    console.log,
  );
  const ctx = await loadCatalogContext(db);
  const { policy, issues } = toPolicy(result.output, ctx.checklist);
  const checked = policy ? await checkAndPrint(client, policy, ctx, result.model, pages) : null;
  const outDir = resolve(import.meta.dirname, '../../../../.data/extractions');
  mkdirSync(outDir, { recursive: true });
  const outFile = `${outDir}/${basename(file, '.pdf')}.${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  writeFileSync(outFile, JSON.stringify({ ...result, schemaIssues: issues, checkedPolicy: checked }, null, 2));

  const tokens = result.rounds.reduce((a, r) => ({ in: a.in + r.inputTokens, cached: a.cached + r.cachedTokens, out: a.out + r.outputTokens }), { in: 0, cached: 0, out: 0 });
  console.log(`${result.model} · ${result.promptVersion} · ${result.rounds.length} rounds · ${(result.totalMs / 1000).toFixed(1)} s · tokens in ${tokens.in} (cached ${tokens.cached}) out ${tokens.out}`);
  result.rounds.forEach((r, i) =>
    console.log(`  round ${i + 1}: ${(r.ms / 1000).toFixed(1)} s, ${r.toolCalls} tool call(s), in ${r.inputTokens} (cached ${r.cachedTokens}), out ${r.outputTokens} (reasoning ${r.reasoningTokens})`),
  );
  console.log(`Tool calls: ${result.toolCalls.map((t) => t.name).join(', ') || 'none'}`);
  console.log(issues.length ? `Schema issues:\n  ${issues.join('\n  ')}` : 'Valid against the core policy schema.');
  console.log(`Saved ${outFile}`);
  if (values.expected) printScore(JSON.parse(readFileSync(resolve(process.env.INIT_CWD ?? process.cwd(), values.expected), 'utf8')), { ...(result.output as object), coreChecklist: policy?.coreChecklist ?? [] });
} finally {
  await close();
}
