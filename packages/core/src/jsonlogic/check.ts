/**
 * JSONLogic shape checks (D-011). We accept only an allow-list of operators: the library also
 * supports map/reduce/throw/try and others, which a policy rule never needs and which would make
 * rules harder to review. Field names in `var` are checked separately (see vars.ts).
 */
/** Operators allowed in policy conditions and expressions. `ratio` is ours (see evaluate.ts). */
export const ALLOWED_JSONLOGIC_OPS = new Set([
  'var', '==', '!=', '===', '!==', '<', '<=', '>', '>=', '!', '!!',
  'and', 'or', 'if', 'in', '+', '-', '*', '/', 'min', 'max', 'ratio',
]);

export type JsonLogicIssue = { path: string; message: string };

/** Problems with a JSONLogic expression; an empty list means it's valid. */
export function checkJsonLogic(logic: unknown, path = '$'): JsonLogicIssue[] {
  if (logic === null || ['boolean', 'number', 'string'].includes(typeof logic)) return [];
  if (Array.isArray(logic)) return logic.flatMap((item, i) => checkJsonLogic(item, `${path}[${i}]`));
  if (typeof logic !== 'object') return [{ path, message: `unsupported value of type ${typeof logic}` }];

  const keys = Object.keys(logic as object);
  if (keys.length !== 1) {
    return [{ path, message: `an operation must have exactly one operator, found ${keys.length}` }];
  }
  const op = keys[0]!;
  if (!ALLOWED_JSONLOGIC_OPS.has(op)) return [{ path, message: `operator "${op}" is not allowed` }];

  const args = (logic as Record<string, unknown>)[op];
  if (op === 'var') {
    const name = Array.isArray(args) ? args[0] : args;
    const valid = typeof name === 'string' && name.length > 0;
    return valid ? [] : [{ path, message: '"var" must name a field, e.g. {"var": "loan.amount"}' }];
  }
  return checkJsonLogic(args, `${path}.${op}`);
}
