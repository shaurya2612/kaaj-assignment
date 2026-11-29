/**
 * What a draft changes compared with the lender's published version (D-048), plus the published
 * version itself, so rules it removed can be shown under their program's name.
 */
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Program } from '@/lib/api-types';

export const useDiff = (versionId: string, enabled = true) =>
  useQuery({ queryKey: ['diff', versionId], queryFn: () => api.diff(versionId), enabled });

export function useChanges(versionId: string, programs: Program[]) {
  const diff = useDiff(versionId);
  const publishedId = diff.data?.publishedVersionId ?? null;
  const published = useQuery({ queryKey: ['version', publishedId], queryFn: () => api.version(publishedId!), enabled: !!diff.data?.diff });
  const names = new Map([...(published.data?.programs ?? []), ...programs].map((p) => [p.key, p.name]));
  return {
    diff: diff.data?.diff,
    hasPublished: !!publishedId,
    publishedNo: published.data?.versionNo ?? null,
    publishedPrograms: published.data?.programs ?? [],
    isLoading: diff.isLoading || (!!diff.data?.diff && published.isLoading),
    isError: diff.isError || published.isError,
    programName: (key: string | null) => (key === null ? null : (names.get(key) ?? null)),
  };
}
