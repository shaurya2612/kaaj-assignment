/**
 * The business page's questions worth answering (D-094): the profile questions that could change a
 * lender's answer on any of the business's open loan requests, summed across them. A question no
 * check needs isn't offered; answering one re-checks the requests it affects, which can surface the next.
 */
import { createBusinessRepo, type Database } from '@lender-match/db';
import { buildApplicationResults } from './application-results';

type Item = Awaited<ReturnType<typeof buildApplicationResults>>['nextQuestions'][number];
export type BusinessQuestion = { field: string; score: number; lendersAffected: number; requests: number; reason: string; definition: Item['definition'] };

const lenders = (n: number) => `${n} ${n === 1 ? 'lender’s answer' : 'lenders’ answers'}`;

/** Sums each profile question across loan requests, most useful first. */
export function combineQuestions(perRequest: readonly (readonly Item[])[]): BusinessQuestion[] {
  const byField = new Map<string, BusinessQuestion>();
  for (const items of perRequest) {
    for (const q of items) {
      if (q.definition?.scope !== 'profile') continue;
      const prev = byField.get(q.field) ?? { field: q.field, score: 0, lendersAffected: 0, requests: 0, reason: '', definition: q.definition };
      byField.set(q.field, { ...prev, score: prev.score + q.score, lendersAffected: prev.lendersAffected + q.lendersAffected, requests: prev.requests + 1 });
    }
  }
  return [...byField.values()]
    .map((q) => ({ ...q, reason: `Could change ${lenders(q.lendersAffected)}${q.requests > 1 ? ` across ${q.requests} loan requests` : ''}` }))
    .sort((a, b) => b.score - a.score || b.lendersAffected - a.lendersAffected || a.field.localeCompare(b.field));
}

export async function businessQuestions(db: Database, businessId: string) {
  const business = await createBusinessRepo(db).get(businessId);
  const open = business.applications.filter((a) => a.status === 'submitted');
  const pages = await Promise.all(open.map((a) => buildApplicationResults(db, a.id)));
  const checked = pages.filter((p) => p.results.length > 0);
  return {
    businessId,
    /** Open loan requests with results; with none, the page falls back to the questions most lenders ask. */
    checkedRequests: checked.length,
    checking: pages.some((p) => p.checking !== null),
    questions: combineQuestions(checked.map((p) => p.nextQuestions)),
  };
}
