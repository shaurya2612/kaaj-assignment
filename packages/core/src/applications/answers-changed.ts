/** Whether a business's answers differ from the ones a finished check used (D-086). */
import type { FieldDefinition } from '../fields/field-definition';
import { stableJson } from '../policy/stable-json';

const blank = (v: unknown) => v === undefined || v === null || v === '';

/**
 * Compares the current answers with a run's saved features, field by field. Only asked fields are
 * compared: derived values (years in business, equipment age) move with the date, not the answers.
 * A blank answer and a missing one count as the same.
 */
export function answersChangedSince(
  answers: Readonly<Record<string, unknown>>,
  snapshot: Readonly<Record<string, unknown>>,
  catalog: readonly Pick<FieldDefinition, 'key' | 'tier'>[],
): string[] {
  const derived = new Set(catalog.filter((f) => f.tier === 'derived').map((f) => f.key));
  const keys = new Set([...Object.keys(answers), ...Object.keys(snapshot)].filter((k) => !derived.has(k)));
  return [...keys]
    .filter((k) => {
      const now = answers[k];
      const then = snapshot[k];
      if (blank(now) && blank(then)) return false;
      return blank(now) !== blank(then) || stableJson(now) !== stableJson(then);
    })
    .sort();
}
