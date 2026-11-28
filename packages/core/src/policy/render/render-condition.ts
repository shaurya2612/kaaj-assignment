/**
 * JSONLogic conditions as words (D-040, D-044): "PayNet MasterScore is provided and Loan amount is
 * over $150,000". Covers every allow-listed operator; anything else falls back to its JSON.
 */
import { fieldLabel, formatValue, joinList } from './format-value';
import type { RenderVocabulary } from './vocabulary';

type Node = unknown;
const varOf = (n: Node): string | undefined =>
  n && typeof n === 'object' && !Array.isArray(n) && 'var' in n ? String(Array.isArray(n.var) ? n.var[0] : n.var) : undefined;

const COMPARE: Record<string, string> = { '>': 'is over', '>=': 'is at least', '<': 'is under', '<=': 'is at most' };

/** An operand: a field's label, a value formatted for the field it's compared with, or arithmetic. */
function operand(n: Node, otherField: string | undefined, vocab: RenderVocabulary): string {
  const field = varOf(n);
  if (field) return fieldLabel(field, vocab);
  if (n && typeof n === 'object' && !Array.isArray(n)) return `(${renderCondition(n, vocab)})`;
  return formatValue(n, otherField ?? null, vocab);
}

export function renderCondition(logic: Node, vocab: RenderVocabulary): string {
  if (!logic || typeof logic !== 'object' || Array.isArray(logic)) return formatValue(logic, null, vocab);
  const [op, raw] = Object.entries(logic)[0] ?? [];
  const args: Node[] = Array.isArray(raw) ? raw : [raw];
  const [a, b] = args;
  const field = varOf(a);
  if (op === 'var') return fieldLabel(String(field), vocab);
  if (op === 'and' || op === 'or') return joinList(args.map((x) => renderCondition(x, vocab)), op);
  if (op === '!') return `not (${renderCondition(a, vocab)})`;
  if (op === '!!') return `${operand(a, undefined, vocab)} is set`;
  if (op === '==' || op === '===' || op === '!=' || op === '!==') {
    const negated = op.startsWith('!');
    if (b === null) return `${operand(a, undefined, vocab)} is ${negated ? 'provided' : 'missing'}`;
    return `${operand(a, undefined, vocab)} is ${negated ? 'not ' : ''}${operand(b, field, vocab)}`;
  }
  if (op && COMPARE[op]) return `${operand(a, undefined, vocab)} ${COMPARE[op]} ${operand(b, field, vocab)}`;
  if (op === 'in' && Array.isArray(b)) {
    return `${operand(a, undefined, vocab)} is ${joinList(b.map((x) => formatValue(x, field ?? null, vocab)), 'or')}`;
  }
  if (op && ['+', '-', '*', '/'].includes(op)) return args.map((x) => operand(x, undefined, vocab)).join(` ${op} `);
  if (op === 'ratio') return `${operand(a, undefined, vocab)} ÷ ${operand(b, undefined, vocab)}`;
  if (op === 'min' || op === 'max') {
    return `the ${op === 'min' ? 'lower' : 'higher'} of ${joinList(args.map((x) => operand(x, undefined, vocab)), 'and')}`;
  }
  return JSON.stringify(logic);
}
