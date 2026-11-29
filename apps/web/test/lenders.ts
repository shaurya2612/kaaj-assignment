/** Lenders with version histories, for the lenders screens. */
import type { LenderSummary, VersionSummary } from '@/lib/api-types';

export const version = (v: Partial<VersionSummary> & Pick<VersionSummary, 'id' | 'versionNo' | 'status'>): VersionSummary => ({
  changeNote: 'Extracted from policy.pdf',
  sourceDocumentId: 'd1',
  publishedAt: v.status === 'draft' ? null : '2026-11-20T10:00:00.000Z',
  createdAt: '2026-11-19T10:00:00.000Z',
  ...v,
});

export const lender = (l: Partial<LenderSummary> & Pick<LenderSummary, 'id' | 'name'>): LenderSummary => {
  const versions = l.versions ?? [];
  return { slug: l.name.toLowerCase().replace(/\s+/g, '-'), publishedVersion: versions.find((v) => v.status === 'published') ?? null, ...l, versions };
};

/** Harbor Point: v1 replaced, v2 live, v3 a draft in review. Cedar: one draft, nothing published. */
export const LENDERS: LenderSummary[] = [
  lender({ id: 'l2', name: 'Cedar Medical Finance', versions: [version({ id: 'c1', versionNo: 1, status: 'draft' })] }),
  lender({
    id: 'l1',
    name: 'Harbor Point Leasing',
    versions: [
      version({ id: 'h3', versionNo: 3, status: 'draft', changeNote: 'Copied from version 2' }),
      version({ id: 'h2', versionNo: 2, status: 'published' }),
      version({ id: 'h1', versionNo: 1, status: 'archived' }),
    ],
  }),
];
