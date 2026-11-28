/**
 * Compares an extraction with a hand-written answer key (D-043 shape). Rules match exactly on
 * program, field, operator, value, condition and severity; "close" means the same program, field and
 * operator but something else differs, which separates a wrong value from a missing rule.
 */
type AnyRule = { program: string | null; field: string | null; operator: string; value: unknown; appliesWhen: unknown; severity: string };
type Output = {
  programs: { key: string; name: string; rank: number }[];
  rules: AnyRule[];
  unmapped: { kind: string; term: string | null }[];
  notRequirements: { kind: string }[];
  coreChecklist: { field: string; status: string }[];
};

/** JSON with sorted object keys and sorted code lists, so equal content compares equal. */
export function canonical(value: unknown): string {
  const norm = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.every((x) => typeof x === 'string') ? [...v].sort() : v.map(norm);
    if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, norm((v as Record<string, unknown>)[k])]));
    return v;
  };
  return JSON.stringify(norm(value ?? null));
}

/**
 * Rewrites harmless differences into one form: a one-code `in` becomes `==`, and a lookup's
 * dimensions are sorted (with each row's matchers moved to match).
 */
export function normalizeRule(r: AnyRule): AnyRule {
  const logic = (n: unknown): unknown => {
    if (Array.isArray(n)) return n.map(logic);
    if (!n || typeof n !== 'object') return n;
    const [op, args] = Object.entries(n)[0]!;
    if (op === 'in' && Array.isArray(args) && Array.isArray(args[1]) && args[1].length === 1) return { '==': [logic(args[0]), args[1][0]] };
    return { [op]: logic(args) };
  };
  let value = r.value;
  if (r.operator === 'lookup' && value && typeof value === 'object') {
    const t = value as { dims: string[]; rows: { when: unknown[]; max: unknown }[] };
    const order = t.dims.map((d, i) => [d, i] as const).sort(([a], [b]) => a.localeCompare(b)).map(([, i]) => i);
    value = { dims: order.map((i) => t.dims[i]), rows: t.rows.map((row) => ({ when: order.map((i) => row.when[i]), max: row.max })) };
  }
  return { ...r, value, appliesWhen: logic(r.appliesWhen ?? null) };
}

const slot = (r: AnyRule) => `${r.program ?? '*'} | ${r.field ?? '-'} | ${r.operator}`;
const full = (r: AnyRule) => `${slot(r)} | ${canonical(r.value)} | ${canonical(r.appliesWhen)} | ${r.severity}`;

const words = (s: string) => s.toLowerCase().replace(/\bprogram\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Maps extracted program keys to the answer key's (keys are arbitrary): by key, then by name, then by
 * rank. A single program where the key has none is treated as lender-wide, since it behaves the same.
 */
export function alignPrograms(expected: Output['programs'], got: Output['programs']): Map<string, string | null> {
  const map = new Map<string, string | null>();
  if (!expected.length && got.length === 1) return map.set(got[0]!.key, null);
  const free = new Set(expected.map((e) => e.key));
  const claim = (g: Output['programs'][number], e: Output['programs'][number] | undefined) => {
    if (!e || !free.has(e.key) || map.has(g.key)) return;
    map.set(g.key, e.key);
    free.delete(e.key);
  };
  for (const g of got) claim(g, expected.find((e) => e.key === g.key));
  for (const g of got) claim(g, expected.find((e) => words(e.name) === words(g.name) || words(e.name).includes(words(g.name)) || words(g.name).includes(words(e.name))));
  for (const g of got) claim(g, expected.find((e) => e.rank === g.rank));
  return map;
}

export type RuleScore = { exact: number; close: number; missing: string[]; extra: string[]; differing: string[]; expected: number; got: number };

export function scoreRules(expected: AnyRule[], got: AnyRule[]): RuleScore {
  const pool = [...got];
  const take = (pred: (r: AnyRule) => boolean) => {
    const i = pool.findIndex(pred);
    return i >= 0 ? pool.splice(i, 1)[0]! : null;
  };
  let exact = 0;
  const unmatched: AnyRule[] = [];
  for (const e of expected) {
    if (take((g) => full(g) === full(e))) exact++;
    else unmatched.push(e);
  }
  const differing: string[] = [];
  const missing: string[] = [];
  for (const e of unmatched) {
    const g = take((x) => slot(x) === slot(e));
    if (g) differing.push(`${full(e)}\n      got ${canonical(g.value)} | ${canonical(g.appliesWhen)} | ${g.severity}`);
    else missing.push(full(e));
  }
  return { exact, close: differing.length, missing, extra: pool.map(full), differing, expected: expected.length, got: got.length };
}

export function scoreExtraction(expected: Output, got: Output) {
  const programMap = alignPrograms(expected.programs, got.programs);
  const aligned = got.rules.map((r) => (r.program !== null && programMap.has(r.program) ? { ...r, program: programMap.get(r.program)! } : r));
  const keys = (xs: { key: string }[]) => xs.map((x) => x.key).sort();
  const kinds = (xs: { kind: string }[]) => xs.map((x) => x.kind).sort();
  const status = (xs: Output['coreChecklist']) => new Map(xs.map((c) => [c.field, c.status]));
  const gotStatus = status(got.coreChecklist);
  const checklistDiffs = expected.coreChecklist.filter((c) => gotStatus.get(c.field) !== c.status).map((c) => `${c.field}: expected ${c.status}, got ${gotStatus.get(c.field) ?? 'nothing'}`);
  return {
    programs: { expected: keys(expected.programs), got: got.programs.map((p) => `${p.key}→${programMap.get(p.key) ?? 'lender-wide'}`) },
    rules: scoreRules(expected.rules.map(normalizeRule), aligned.map(normalizeRule)),
    unmapped: { expected: expected.unmapped.map((u) => `${u.kind}: ${u.term}`), got: got.unmapped.map((u) => `${u.kind}: ${u.term}`) },
    notRequirements: { expected: kinds(expected.notRequirements), got: kinds(got.notRequirements) },
    checklist: { agree: expected.coreChecklist.length - checklistDiffs.length, of: expected.coreChecklist.length, diffs: checklistDiffs },
  };
}
