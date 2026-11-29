import { describe, expect, it } from 'vitest';
import { TOOL_DEFINITIONS } from '../definitions';

describe('TOOL_DEFINITIONS', () => {
  it('defines the four lookup tools as strict functions (D-036)', () => {
    expect(TOOL_DEFINITIONS.map((t) => [t.name, t.strict])).toEqual([
      ['search_taxonomy', true],
      ['browse_taxonomy', true],
      ['search_fields', true],
      ['list_fields', true],
    ]);
  });

  it('lets taxonomy search cover both lists with kind "any"', () => {
    type Shape = { properties: { queries: { items: { properties: { kind: { enum: string[] } } } } } };
    const queries = (TOOL_DEFINITIONS[0]!.parameters as Shape).properties.queries.items.properties;
    expect(queries.kind.enum).toEqual(['industry', 'equipment', 'any']);
  });
});
