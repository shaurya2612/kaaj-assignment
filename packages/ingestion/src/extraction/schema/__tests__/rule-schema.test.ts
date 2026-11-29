import { OPERATORS } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { ruleDef } from '../rule-schema';

const options = ruleDef().anyOf as { properties: Record<string, { enum?: string[]; anyOf?: unknown[]; type?: string }> }[];
const optionFor = (op: string) => options.find((o) => o.properties.operator!.enum![0] === op)!;

describe('ruleDef', () => {
  it('has one option per operator', () => {
    expect(options.map((o) => o.properties.operator!.enum![0])).toEqual([...OPERATORS]);
  });

  it('pairs document, pricing and manual operators with their only severity (D-026)', () => {
    expect(optionFor('require_docs').properties.severity!.enum).toEqual(['doc_requirement']);
    expect(optionFor('rate_adjustment').properties.severity!.enum).toEqual(['pricing']);
    expect(optionFor('manual').properties.severity!.enum).toEqual(['manual_check']);
    expect(optionFor('min').properties.severity!.enum).toEqual(['hard', 'soft']);
  });

  it('requires a field for checks, leaves it out for documents and pricing, and allows one for manual checks', () => {
    expect(optionFor('min').properties.field).toEqual({ type: 'string' });
    expect(optionFor('require_docs').properties.field).toBeUndefined();
    expect(optionFor('manual').properties.field!.anyOf).toHaveLength(2);
  });

  it('only asks for the properties each operator uses (D-045)', () => {
    expect(Object.keys(optionFor('is_false').properties)).not.toContain('value');
    expect(Object.keys(optionFor('min').properties)).not.toContain('message');
    expect(Object.keys(optionFor('min').properties)).not.toContain('terms');
    expect(Object.keys(optionFor('not_in').properties)).toContain('terms');
    expect(Object.keys(optionFor('manual').properties)).toContain('message');
    for (const o of options) expect(Object.keys(o.properties)).not.toContain('whenMissing');
  });
});
