import { describe, expect, it } from 'vitest';
import { ApiError } from '../api';
import { friendlyError, friendlyFailure } from '../friendly-error';

describe('friendlyError', () => {
  it('explains a check still running and a withdrawn request in plain words', () => {
    const err = (code: string) => new ApiError(409, { code, message: code });
    expect(friendlyError(err('run_in_progress'))).toMatch(/still being checked.*Wait for the check to finish/);
    expect(friendlyError(err('withdrawn'))).toMatch(/was withdrawn.*Start a new loan request/);
  });

  it('says what happened and what to do, never the raw message', () => {
    const mismatch = new ApiError(409, { code: 'lender_mismatch', message: 'already uploaded for another lender (6a1b…)' });
    expect(friendlyError(mismatch)).toBe('This file was already uploaded for a different lender. Choose that lender, or upload a different file.');
    expect(friendlyError(new ApiError(500, { code: 'internal', message: 'stack…' }))).toBe('Something went wrong. Try again in a moment.');
    expect(friendlyError(new TypeError('Failed to fetch'))).toMatch(/Couldn’t connect/);
    expect(friendlyError(new ApiError(503, { code: 'model_unavailable', message: 'needs OPENAI_API_KEY' }))).toMatch(/Pick an existing question instead/);
  });

  it('explains review conflicts: a published version, and sentences still open', () => {
    expect(friendlyError(new ApiError(409, { code: 'not_draft', message: 'version 1 is published' }))).toMatch(/already published/);
    expect(friendlyError(new ApiError(409, { code: 'publish_blocked', message: '4 unmapped' }))).toMatch(/have no rule/);
  });
});

describe('friendlyFailure', () => {
  it('explains a run that did not finish in plain words', () => {
    expect(friendlyFailure('llm-extract: 429 rate limit')).toMatch(/busy/);
    expect(friendlyFailure("validate-draft: the model's output isn't a valid policy: rules.0")).toMatch(/couldn’t be turned into policy rules/);
    expect(friendlyFailure('llm-extract: Missing credentials. Please set the OPENAI_API_KEY environment variable.')).toMatch(/isn’t connected to the reading service/);
    expect(friendlyFailure(null)).toBe('Something went wrong while reading this policy. Try again.');
  });
});
