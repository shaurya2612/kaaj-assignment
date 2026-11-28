/** Prints an extraction's score against an answer key. */
import { scoreExtraction } from './score-extraction';

export function printScore(expected: unknown, got: unknown): void {
  const s = scoreExtraction(expected as never, got as never);
  const r = s.rules;
  console.log(`\nRules: ${r.exact}/${r.expected} exact, ${r.close} close, ${r.missing.length} missing, ${r.extra.length} extra (extracted ${r.got})`);
  for (const d of r.differing) console.log(`  ≈ ${d}`);
  for (const m of r.missing) console.log(`  − ${m}`);
  for (const x of r.extra) console.log(`  + ${x}`);
  console.log(`Programs: expected ${s.programs.expected.join(', ')} | got ${s.programs.got.join(', ')}`);
  console.log(`Unmapped: expected [${s.unmapped.expected.join('; ')}]\n          got      [${s.unmapped.got.join('; ')}]`);
  console.log(`Not requirements: expected ${s.notRequirements.expected.join(', ')} | got ${s.notRequirements.got.join(', ')}`);
  console.log(`Core checklist: ${s.checklist.agree}/${s.checklist.of} agree${s.checklist.diffs.length ? `\n  ${s.checklist.diffs.join('\n  ')}` : ''}`);
}
