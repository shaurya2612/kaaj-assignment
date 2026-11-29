/** Request and response schemas shared by the routes; they also describe the API in `/docs`. */
import { z } from 'zod';
import { ErrorBody } from './errors';

export const IdParams = z.object({ id: z.uuid() });

/** A rule, program or field body is checked against the core schema in the handler (D-050). */
export const LooseBody = z.record(z.string(), z.unknown()).describe('validated against the core schema; see DECISIONS.md D-009 and D-026');

/** Big objects are documented by their main keys; the rest passes through. */
export const VersionBody = z.looseObject({
  id: z.uuid(),
  lenderId: z.uuid(),
  versionNo: z.number(),
  status: z.enum(['draft', 'published', 'archived']),
  programs: z.array(z.looseObject({ id: z.uuid(), key: z.string(), name: z.string() })),
  rules: z.array(z.looseObject({ id: z.uuid(), operator: z.string() })),
  unmapped: z.array(z.looseObject({ id: z.uuid(), category: z.string() })),
});

/** A JSON object whose shape is described in the route summary; nothing is stripped. */
export const Json = z.looseObject({});
export const NoContent = z.null().describe('no content');

export const errors = (...statuses: (400 | 404 | 409 | 422)[]) => Object.fromEntries(statuses.map((s) => [s, ErrorBody]));
