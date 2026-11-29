/**
 * Where a lender's policy stands, for the lenders pages: the version used for matching, and the draft a
 * reviewer should carry on with instead of starting another (D-060). A draft older than the published
 * version is left over from before that publish, so it doesn't count as the one in progress.
 */
import type { LenderSummary, VersionSummary } from '@/lib/api-types';

export type DraftState = { published: VersionSummary | null; openDraft: VersionSummary | null };

export function draftState(lender: LenderSummary): DraftState {
  const published = lender.versions.find((v) => v.status === 'published') ?? null;
  const drafts = lender.versions.filter((v) => v.status === 'draft' && (!published || v.versionNo > published.versionNo));
  const openDraft = drafts.reduce<VersionSummary | null>((a, v) => (!a || v.versionNo > a.versionNo ? v : a), null);
  return { published, openDraft };
}

/** A version's status in words, as the history lists it. */
export function versionStatusWord(v: VersionSummary, state: DraftState): string {
  if (v.status === 'published') return 'Used for matching';
  if (v.status === 'archived') return 'Replaced';
  return v.id === state.openDraft?.id ? 'Draft in review' : 'Old draft, never published';
}
