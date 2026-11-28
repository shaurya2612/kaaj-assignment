/**
 * Runs a tool call from the model against the injected lookup functions. Ingestion never imports the
 * database: the caller passes these in (D-035 pattern). A bad call returns an error message to the
 * model instead of failing the extraction, so it can correct itself.
 */
import type { FieldGroup, TaxonomyKind } from '@lender-match/core';

export type ExtractionTools = {
  searchTaxonomy(queries: { kind: TaxonomyKind | 'any'; term: string }[]): Promise<unknown>;
  browseTaxonomy(kind: TaxonomyKind, parent: string | null): Promise<unknown>;
  searchFields(queries: { phrase: string; description: string | null }[]): Promise<unknown>;
  listFields(group: FieldGroup): Promise<unknown>;
};

export type ToolCallLog = { name: string; arguments: unknown; result: unknown; ms: number };

export async function dispatchToolCall(tools: ExtractionTools, name: string, rawArguments: string): Promise<ToolCallLog> {
  const started = performance.now();
  // Shapes are guaranteed by the strict tool schemas; anything else becomes an error for the model.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let args: Record<string, any> = {};
  let result: unknown;
  try {
    args = JSON.parse(rawArguments);
    if (name === 'search_taxonomy') result = await tools.searchTaxonomy(args.queries);
    else if (name === 'browse_taxonomy') result = await tools.browseTaxonomy(args.kind, args.parent);
    else if (name === 'search_fields') result = await tools.searchFields(args.queries);
    else if (name === 'list_fields') result = await tools.listFields(args.group);
    else result = { error: `unknown tool "${name}"` };
  } catch (err) {
    result = { error: (err as Error).message };
  }
  return { name, arguments: args, result, ms: Math.round(performance.now() - started) };
}
