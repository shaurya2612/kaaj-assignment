/** A draft (VERSION, v1) compared with a published version 1 (v0): the answers the "What changed" tab needs. */
import type { PolicyDiff, Program } from '@lender-match/core';
import type { Version, VersionDiff } from '@/lib/api-types';
import { rule, VERSION } from './version';

const program = (p: Partial<Program> & Pick<Program, 'key' | 'name'>): Program =>
  ({ rank: 1, appliesWhen: null, description: null, rateNote: null, source: null, ...p }) as Program;

export const PUBLISHED: Version = {
  ...VERSION,
  id: 'v0',
  versionNo: 1,
  status: 'published',
  programs: [{ ...VERSION.programs[1]!, id: 'p0', key: 'old_est', rateNote: 'Rates from 6.99%.' }, { ...VERSION.programs[0]!, id: 'p9', key: 'gone', name: 'Startup' }],
};

const fico = { operator: 'min', field: 'guarantor.fico', severity: 'hard' } as const;

export const DIFF: PolicyDiff = {
  programs: {
    added: [program({ key: 'new', name: 'New Practice', rank: 2, appliesWhen: { '<': [{ var: 'business.years_in_business' }, 2] } })],
    removed: [],
    changed: [
      {
        before: program({ key: 'old_est', name: 'Established Practice', rateNote: 'Rates from 6.99%.' }),
        after: program({ key: 'est', name: 'Established Practice', rateNote: 'Rates from 7.25%.' }),
        changed: ['rateNote'],
      },
    ],
  },
  rules: {
    added: [rule({ id: 'x1', operator: 'max', field: 'loan.amount', value: 750000, severity: 'hard' })],
    removed: [rule({ id: 'x2', operator: 'not_in', field: 'business.state', value: ['NV'], severity: 'soft', program: 'gone' })],
    changed: [{ before: rule({ id: 'x3', ...fico, value: 660, program: 'old_est' }), after: rule({ id: 'x4', ...fico, value: 680, program: 'est' }), changed: ['value'] }],
    unchanged: 4,
  },
};

/** The review page's answers plus its diff, for a draft of a lender with a published version. */
export const diffApi = (answer: VersionDiff = { publishedVersionId: 'v0', diff: DIFF }) => ({
  'GET /versions/v1/diff': answer,
  'GET /versions/v0': PUBLISHED,
});
