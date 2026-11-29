/**
 * Review flags in plain words (D-007, D-052). Each check's code gets a short title; its message is
 * shown beneath with field keys swapped for labels. Messages written for engineers get their own
 * explanation instead, and the original goes under "Details for support".
 */
import type { RuleFlag } from '@lender-match/core';
import type { Catalog } from '@/lib/catalog';

export type FlagWords = {
  title: string;
  detail: string;
  /** The raw message, when `detail` replaces it. */
  support: string | null;
  /** A note from the reader of the policy rather than a problem found by a check. */
  isNote: boolean;
};

const TITLES: Record<string, string> = {
  quote_not_found: 'The quoted text isn’t in the policy',
  quote_wrong_page: 'The quote is on a different page',
  no_source: 'No quote from the policy',
  number_not_in_quote: 'A number isn’t in the quote',
  out_of_range: 'A value looks out of range',
  not_whole_number: 'A value should be a whole number',
  min_above_max: 'Two policy rules contradict each other',
  invalid_option: 'An option isn’t recognised',
  reads_differently: 'May not match the policy’s wording',
  wording_soft: 'The policy may mean this as a preference',
  wording_manual: 'The policy may leave this to judgement',
  model_not_desired: 'The policy says “not desired”',
};

/** Messages that name operators or data types: replaced by an explanation in words. */
const REWRITTEN: Record<string, { title: string; detail: string }> = {
  operator_mismatch: {
    title: 'This kind of check doesn’t suit the answer',
    detail: 'The answer to this question can’t be compared this way. Change the policy rule, or reject it and decide on its sentence under “Sentences without a rule”.',
  },
  unknown_field: {
    title: 'Asks about something the system doesn’t record',
    detail: 'Reject it, or decide on its sentence under “Sentences without a rule”.',
  },
};

export function flagWords(flag: RuleFlag, catalog: Catalog): FlagWords {
  const rewritten = REWRITTEN[flag.code];
  if (rewritten) return { ...rewritten, support: flag.message, isNote: false };
  const isNote = flag.code === 'model_note';
  const title = isNote ? 'Note from the reading' : (TITLES[flag.code] ?? 'Flagged by a check');
  return { title, detail: catalog.humanize(flag.message), support: null, isNote };
}
