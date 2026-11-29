/** The JSONLogic type, and the Zod schema that validates it inside rules, programs and fields. */
import { z } from 'zod';
import { checkJsonLogic } from './check';

export type JsonLogic =
  | null
  | boolean
  | number
  | string
  | JsonLogic[]
  | { [operator: string]: JsonLogic };

/** A JSONLogic expression that only uses allowed operators (field names are checked separately). */
export const JsonLogic = z.custom<JsonLogic>().superRefine((value, ctx) => {
  for (const issue of checkJsonLogic(value)) {
    ctx.addIssue({ code: 'custom', message: `${issue.path}: ${issue.message}` });
  }
});
