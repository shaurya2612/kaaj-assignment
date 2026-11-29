/**
 * Which fields a reader may see (D-056): active fields, plus the provisional ones introduced in the
 * draft being reviewed. Extraction, other drafts and applicants see active fields only.
 */
import { eq, or, type SQL } from 'drizzle-orm';
import { fieldDefinitions } from '../schema';

export const visibleFields = (versionId?: string | null): SQL =>
  versionId ? or(eq(fieldDefinitions.status, 'active'), eq(fieldDefinitions.introducedInVersionId, versionId))! : eq(fieldDefinitions.status, 'active');
