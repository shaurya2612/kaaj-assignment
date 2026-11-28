/**
 * Lookup tables for the `lookup` operator: the first row whose matchers all hold gives the maximum
 * allowed value. `max: null` means "not offered" (Citizens "Not desired" / "NA").
 */
import { z } from 'zod';
import { FieldKey } from '../fields/field-definition';

/** One condition on a lookup dimension: an exact value, or a range where null means open-ended. */
export const LookupMatcher = z.union([
  z.object({ eq: z.union([z.string(), z.number(), z.boolean()]) }),
  z.object({ between: z.tuple([z.number().nullable(), z.number().nullable()]) }),
]);

export const LookupTable = z
  .object({
    dims: z.array(FieldKey).min(1),
    rows: z.array(z.object({ when: z.array(LookupMatcher).min(1), max: z.number().nullable() })).min(1),
  })
  .superRefine((t, ctx) => {
    t.rows.forEach((row, i) => {
      if (row.when.length !== t.dims.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['rows', i, 'when'],
          message: `row has ${row.when.length} conditions but the table has ${t.dims.length} dims`,
        });
      }
    });
  });
export type LookupTable = z.infer<typeof LookupTable>;
