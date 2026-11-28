import { describe, expect, it } from 'vitest';
import { dispatchToolCall, type ExtractionTools } from '../dispatch';

const tools: ExtractionTools = {
  searchTaxonomy: async (q) => ({ called: 'searchTaxonomy', q }),
  browseTaxonomy: async (kind, parent) => ({ called: 'browseTaxonomy', kind, parent }),
  searchFields: async (q) => ({ called: 'searchFields', q }),
  listFields: async (group) => {
    if (group === 'deal') throw new Error('database down');
    return { called: 'listFields', group };
  },
};

describe('dispatchToolCall', () => {
  it('routes each tool to its function with the parsed arguments, and logs the call', async () => {
    const log = await dispatchToolCall(tools, 'browse_taxonomy', '{"kind":"equipment","parent":null}');
    expect(log).toMatchObject({ name: 'browse_taxonomy', arguments: { kind: 'equipment', parent: null }, result: { called: 'browseTaxonomy', kind: 'equipment', parent: null } });
    expect(typeof log.ms).toBe('number');
    expect((await dispatchToolCall(tools, 'search_fields', '{"queries":[]}')).result).toEqual({ called: 'searchFields', q: [] });
  });

  it('returns an error to the model for an unknown tool, bad JSON, or a failing lookup, instead of throwing', async () => {
    expect((await dispatchToolCall(tools, 'drop_tables', '{}')).result).toEqual({ error: 'unknown tool "drop_tables"' });
    expect((await dispatchToolCall(tools, 'list_fields', '{not json')).result).toMatchObject({ error: expect.any(String) });
    expect((await dispatchToolCall(tools, 'list_fields', '{"group":"deal"}')).result).toEqual({ error: 'database down' });
  });
});
