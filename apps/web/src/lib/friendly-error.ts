/**
 * Reviewers aren't technical: errors are said in plain words with what to do next. The raw text is
 * kept for a collapsed "details" view, never shown as the main message.
 */
import { ApiError } from './api';

const BY_CODE: Record<string, string> = {
  lender_mismatch: 'This file was already uploaded for a different lender. Choose that lender, or upload a different file.',
  invalid_pdf: 'This file couldn’t be opened as a PDF. Try saving or exporting it again, then upload it.',
  validation_failed: 'Some of the details aren’t filled in correctly. Check them and try again.',
  not_found: 'This item no longer exists. It may have been removed.',
  not_draft: 'This version is already published, so it can’t be changed. Make a new draft from it to change it.',
  publish_blocked: 'Some sentences still have no rule. Decide on each one under “Sentences without a rule”, then publish.',
  already_resolved: 'Someone already decided on this sentence. Refresh the page to see the latest.',
  not_resolved: 'This sentence is already open again. Refresh the page to see the latest.',
  duplicate: 'A question with this name already exists. Pick it from the list instead.',
  model_unavailable: 'New questions can’t be checked on this server yet: it isn’t connected to the reading service. Pick an existing question instead, or ask whoever runs the server to add an OpenAI key.',
  run_in_progress: 'Lenders are still being checked for this loan request. Wait for the check to finish, then try again.',
  withdrawn: 'This loan request was withdrawn, so it can’t be checked or changed. Start a new loan request instead.',
  fst_req_file_too_large: 'This file is too large. Upload a PDF smaller than 25 MB.',
};

/** What to tell the reviewer about a failed request. */
export function friendlyError(err: unknown): string {
  if (err instanceof ApiError) return BY_CODE[err.body.code] ?? 'Something went wrong. Try again in a moment.';
  return 'Couldn’t connect. Check your internet connection and try again.';
}

/** What to tell the reviewer about a policy that didn't finish reading, from the run's stored error. */
export function friendlyFailure(error: string | null): string {
  const e = (error ?? '').toLowerCase();
  if (/rate limit|429|timed out|timeout|overloaded|503/.test(e)) return 'The reading service was busy, so this policy didn’t finish. Try again in a few minutes.';
  if (e.includes('not a valid policy') || e.includes("isn't a valid policy")) {
    return 'This document couldn’t be turned into policy rules. It may be a scan or have an unusual layout. Try again, and if it fails again, enter its rules by hand.';
  }
  if (e.includes('openai_api_key') || e.includes('missing credentials')) {
    return 'This server isn’t connected to the reading service, so policies can’t be read yet. Ask whoever runs the server to add an OpenAI key, then try again.';
  }
  if (e.includes('not found')) return 'The uploaded file couldn’t be found. Upload it again.';
  return 'Something went wrong while reading this policy. Try again.';
}
