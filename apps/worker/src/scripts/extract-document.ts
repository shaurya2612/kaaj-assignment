/**
 * Runs one extraction end to end, outside Hatchet: store the PDF, extract page text, refresh vectors,
 * run the model with database-backed lookup tools, save the result, and score it if an answer key is
 * given. Usage: pnpm extract <file.pdf> [--expected answer.json] [--lender "Name"] [--effort low|medium|high] [--model id]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { browseTaxonomy, createDb, createDocumentRepo, fieldDefinitions, listFields, loadCatalogContext, refreshEmbeddings, searchFields, searchTaxonomy } from '@lender-match/db';
import { createLocalStorage, createOpenAIEmbedder, extractDocumentText, runExtraction, storageDirFromEnv, storeDocument, toPolicy } from '@lender-match/ingestion';
import { checkAndPrint } from './check-extraction';
import OpenAI from 'openai';
import { printScore } from './print-score';

const { positionals, values } = parseArgs({ allowPositionals: true, options: { expected: { type: 'string' }, lender: { type: 'string' }, effort: { type: 'string' }, model: { type: 'string' } } });
const file = resolve(process.env.INIT_CWD ?? process.cwd(), positionals[0] ?? '');
const { db, close } = createDb();
try {
  const deps = { repo: createDocumentRepo(db), storage: createLocalStorage(storageDirFromEnv()) };
  const bytes = new Uint8Array(readFileSync(file));
  const { document } = await storeDocument(deps, { filename: basename(file), bytes });
  const { pages } = await extractDocumentText(deps, document.id);
  const embedder = createOpenAIEmbedder();
  const client = new OpenAI();
  const refreshed = await refreshEmbeddings(db, embedder);
  const fields = await db.select().from(fieldDefinitions);
  console.log(`${basename(file)}: ${pages.length} page(s); ${fields.length} fields; ${refreshed} vectors refreshed. Extracting…`);

  const result = await runExtraction(
    {
      client,
      tools: {
        searchTaxonomy: (q) => searchTaxonomy(db, embedder, q),
        browseTaxonomy: (kind, parent) => browseTaxonomy(db, kind, parent),
        searchFields: (q) => searchFields(db, embedder, q),
        listFields: (group) => listFields(db, group),
      },
      options: {
        ...(values.effort ? { reasoningEffort: values.effort as 'low' | 'medium' | 'high' } : {}),
        ...(values.model ? { model: values.model } : {}),
      },
    },
    { doc: { filename: basename(file), pdf: bytes, pages, lenderName: values.lender ?? null }, fields },
  );
  const catalog = {
    coreFields: fields.filter((f) => f.tier === 'core').map((f) => f.key),
    derivedFrom: Object.fromEntries(fields.filter((f) => f.derivedFrom).map((f) => [f.key, f.derivedFrom!.fields])),
  };
  const { policy, issues } = toPolicy(result.output, catalog);
  const checked = policy ? await checkAndPrint(client, policy, await loadCatalogContext(db), result.model, pages) : null;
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
