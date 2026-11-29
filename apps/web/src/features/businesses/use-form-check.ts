/** Checks a form before saving (D-089): required questions answered and every answer valid, in plain words. */
import { formProblems } from '@lender-match/core/browser';
import { useState } from 'react';
import type { Field } from '@/lib/api-types';

/** The id FieldInput gives a question's control, so the first problem can be brought into view. */
export const fieldControlId = (key: string) => `field-${key.replace(/\./g, '-')}`;

export function useFormCheck() {
  const [errors, setErrors] = useState<Record<string, string>>({});

  /** Returns true when the form can be saved; otherwise marks each problem and focuses the first. */
  const check = (fields: readonly Field[], values: Readonly<Record<string, unknown>>, saved?: Readonly<Record<string, unknown>>) => {
    const problems = formProblems(fields, values, { requireCore: true, saved });
    setErrors(problems);
    const first = fields.find((f) => problems[f.key]);
    if (first) {
      const el = document.getElementById(fieldControlId(first.key));
      el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
      el?.focus?.();
    }
    return !first;
  };

  /** Marks given questions (e.g. the ones a check found missing) without checking anything else. */
  const flag = (keys: readonly string[], message: string) => {
    setErrors(Object.fromEntries(keys.map((k) => [k, message])));
    const el = keys.length ? document.getElementById(fieldControlId(keys[0]!)) : null;
    el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  };

  /** Clears a question's problem once it's changed. */
  const clear = (key: string) =>
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  return { errors, count: Object.keys(errors).length, check, flag, clear };
}
