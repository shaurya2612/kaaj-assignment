/**
 * Checks a whole field catalog for problems a single field's schema can't see: duplicate keys,
 * and `derivedFrom` or `askWhen` pointing at fields that don't exist (D-012, D-025, D-027).
 */
import { collectVars } from '../jsonlogic';
import type { FieldDefinition } from './field-definition';

type CatalogField = Pick<FieldDefinition, 'key' | 'tier' | 'derivedFrom' | 'askWhen'>;

/** Returns problems; an empty list means the catalog is consistent. */
export function checkFieldCatalog(fields: readonly CatalogField[]): string[] {
  const problems: string[] = [];
  const keys = new Set<string>();
  for (const f of fields) {
    if (keys.has(f.key)) problems.push(`duplicate field "${f.key}"`);
    keys.add(f.key);
  }

  for (const f of fields) {
    for (const source of f.derivedFrom?.fields ?? []) {
      if (source === f.key) problems.push(`"${f.key}" is derived from itself`);
      else if (!keys.has(source)) problems.push(`"${f.key}" is derived from unknown field "${source}"`);
    }
    for (const v of f.askWhen === null ? [] : collectVars(f.askWhen)) {
      if (v === f.key) problems.push(`"${f.key}" has an ask_when that reads itself`);
      else if (!keys.has(v)) problems.push(`"${f.key}" has an ask_when that reads unknown field "${v}"`);
    }
  }
  return problems;
}
