/** Shared state for an edit page: start from the saved answers, highlight the missing ones, save only changes. */
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { Field } from '@/lib/api-types';
import { useFormCheck } from './use-form-check';

export const MISSING_MESSAGE = 'Lenders need this answer before they can be checked.';

const blank = (v: unknown) => v === undefined || v === null || v === '';

/** What to send: changed answers, and null for ones that were cleared. */
export function changedAnswers(fields: readonly Field[], saved: Readonly<Record<string, unknown>>, values: Readonly<Record<string, unknown>>) {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const now = values[f.key];
    const then = saved[f.key];
    if (blank(now) && blank(then)) continue;
    if (blank(now)) out[f.key] = null;
    else if (JSON.stringify(now) !== JSON.stringify(then)) out[f.key] = now;
  }
  return out;
}

export function useEditAnswers(saved: Readonly<Record<string, unknown>> | undefined, ready: boolean) {
  const [params] = useSearchParams();
  const missing = (params.get('missing') ?? '').split(',').filter(Boolean);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const formCheck = useFormCheck();
  const started = useRef(false);

  // Once the saved answers and questions have loaded, start from them and highlight what's missing.
  useEffect(() => {
    if (!ready || !saved || started.current) return;
    started.current = true;
    setValues({ ...saved });
    if (missing.length) formCheck.flag(missing, MISSING_MESSAGE);
  }, [ready, saved, missing, formCheck]);

  const onChange = (key: string, value: unknown) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    formCheck.clear(key);
  };

  return { values, onChange, formCheck, from: params.get('from'), check: params.get('check'), missing };
}
