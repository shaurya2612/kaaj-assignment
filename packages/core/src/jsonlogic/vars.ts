/** Which fields a JSONLogic expression reads. */

/** Every field an expression reads, deduplicated, in first-seen order. */
export function collectVars(logic: unknown): string[] {
  const found = new Set<string>();
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (node === null || typeof node !== 'object') return;
    for (const [op, args] of Object.entries(node)) {
      if (op !== 'var') walk(args);
      else {
        const name = Array.isArray(args) ? args[0] : args;
        if (typeof name === 'string' && name) found.add(name);
      }
    }
  };
  walk(logic);
  return [...found];
}

/** Variables in an expression that aren't in the allowed set (the field catalog). */
export function unknownVars(logic: unknown, knownFields: ReadonlySet<string>): string[] {
  return collectVars(logic).filter((name) => !knownFields.has(name));
}

const NULL_COMPARISONS = new Set(['==', '!=', '===', '!==']);
const varName = (x: unknown) =>
  x !== null && typeof x === 'object' && 'var' in x && typeof x.var === 'string' ? x.var : undefined;

/**
 * Fields the expression deliberately compares with null, such as Stearns' "If no Paynet":
 * `{"==": [{"var": "credit.paynet"}, null]}`. For these, a missing value is the answer (D-028).
 */
export function nullTestedVars(logic: unknown): Set<string> {
  const found = new Set<string>();
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (node === null || typeof node !== 'object') return;
    for (const [op, args] of Object.entries(node)) {
      if (NULL_COMPARISONS.has(op) && Array.isArray(args) && args.length === 2) {
        const [a, b] = args;
        if (b === null && varName(a)) found.add(varName(a)!);
        if (a === null && varName(b)) found.add(varName(b)!);
      }
      walk(args);
    }
  };
  walk(logic);
  return found;
}
