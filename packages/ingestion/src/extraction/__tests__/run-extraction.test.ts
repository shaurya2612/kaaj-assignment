import { describe, expect, it } from 'vitest';
import { ExtractionError, runExtraction, type ExtractionClient } from '../run-extraction';
import type { ExtractionTools } from '../tools/dispatch';

const doc = { filename: 'a.pdf', pdf: new Uint8Array([1]), pages: [{ page: 1, text: 'FICO 700' }], lenderName: null };
const fields = [{ key: 'guarantor.fico', label: 'FICO', question: 'Score?', inputType: 'number' as const, unit: null, tier: 'core' as const }];
const usage = { input_tokens: 100, output_tokens: 10, input_tokens_details: { cached_tokens: 40 }, output_tokens_details: { reasoning_tokens: 6 } };
const toolCall = (name: string, args: object) => ({ type: 'function_call', name, arguments: JSON.stringify(args), call_id: `call_${name}` });
const answer = (text: string, status = 'completed') => ({ id: 'final', model: 'test-model', status, output: [], output_text: text, usage });

/** Replays scripted responses and records each request. */
function scriptedClient(responses: object[]) {
  const requests: Record<string, unknown>[] = [];
  const client = { responses: { create: async (req: Record<string, unknown>) => (requests.push(req), responses.shift()) } } as unknown as ExtractionClient;
  return { client, requests };
}
const tools: ExtractionTools = {
  searchTaxonomy: async () => [{ code: 'cannabis' }],
  browseTaxonomy: async () => [],
  searchFields: async () => [],
  listFields: async () => [],
};

describe('runExtraction', () => {
  it('runs tool calls, sends results back on the same conversation, and returns the parsed answer with logs', async () => {
    const { client, requests } = scriptedClient([
      { id: 'r1', model: 'test-model', output: [toolCall('search_taxonomy', { queries: [{ kind: 'any', term: 'Cannabis' }] })], usage },
      answer('{"rules":[]}'),
    ]);
    const result = await runExtraction({ client, tools }, { doc, fields });
    expect(result.output).toEqual({ rules: [] });
    expect(result.toolCalls).toMatchObject([{ name: 'search_taxonomy', result: [{ code: 'cannabis' }] }]);
    expect(result.rounds).toHaveLength(2);
    expect(result.rounds[0]).toMatchObject({ inputTokens: 100, cachedTokens: 40, reasoningTokens: 6, toolCalls: 1 });
    expect(requests[1]).toMatchObject({ previous_response_id: 'r1', input: [{ type: 'function_call_output', call_id: 'call_search_taxonomy', output: '[{"code":"cannabis"}]' }] });
    expect(result.promptVersion).toMatch(/^extract-policy\//);
  });

  it('switches tools off on the last allowed round so the model has to answer', async () => {
    const { client, requests } = scriptedClient([
      { id: 'r1', model: 'm', output: [toolCall('list_fields', { group: 'credit' })], usage },
      answer('{}'),
    ]);
    await runExtraction({ client, tools, options: { maxRounds: 2 } }, { doc, fields });
    expect(requests.map((r) => r.tool_choice)).toEqual(['auto', 'none']);
    expect(requests[0]).toMatchObject({ text: { format: { type: 'json_schema', strict: true } }, reasoning: { effort: 'medium' } });
  });

  it('fails clearly when the answer is cut off or not JSON', async () => {
    await expect(runExtraction({ client: scriptedClient([answer('{"rul', 'incomplete')]).client, tools }, { doc, fields })).rejects.toThrow(ExtractionError);
    await expect(runExtraction({ client: scriptedClient([answer('sorry')]).client, tools }, { doc, fields })).rejects.toThrow(/did not return JSON/);
  });
});
