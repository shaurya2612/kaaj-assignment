import { describe, expect, it } from 'vitest';
import { dispatchToolCall, type ExtractionTools } from '../dispatch';

const tools: ExtractionTools = {
  searchTaxonomy: async (q) => ({ called: 'searchTaxonomy', q }),
  searchFields: async (q) => {
    if (q.some((x) => x.phrase === 'boom')) throw new Error('database down');
    return { called: 'searchFields', q };
  },
};

describe('dispatchToolCall', () => {
  it('routes each tool to its function with the parsed arguments, and logs the call', async () => {
    const log = await dispatchToolCall(tools, 'search_taxonomy', '{"queries":[{"kind":"equipment","term":"Forklift"}]}');
    expect(log).toMatchObject({ name: 'search_taxonomy', arguments: { queries: [{ kind: 'equipment', term: 'Forklift' }] }, result: { called: 'searchTaxonomy', q: [{ kind: 'equipment', term: 'Forklift' }] } });
    expect(typeof log.ms).toBe('number');
    expect((await dispatchToolCall(tools, 'search_fields', '{"queries":[]}')).result).toEqual({ called: 'searchFields', q: [] });
  });

  it('returns an error to the model for an unknown tool, bad JSON, or a failing lookup, instead of throwing', async () => {
    expect((await dispatchToolCall(tools, 'drop_tables', '{}')).result).toEqual({ error: 'unknown tool "drop_tables"' });
    expect((await dispatchToolCall(tools, 'search_fields', '{not json')).result).toMatchObject({ error: expect.any(String) });
    expect((await dispatchToolCall(tools, 'search_fields', '{"queries":[{"phrase":"boom","description":null}]}')).result).toEqual({ error: 'database down' });
  });
});
