/** A lender card's note when a policy change altered its result, and its earlier results (D-084). */
import { History } from 'lucide-react';
import type { LenderResult } from '@/lib/business-api-types';

const STATUS_LABEL: Record<LenderResult['status'], string> = {
  eligible: 'Eligible',
  needs_info: 'Needs more information',
  ineligible: 'Not eligible',
  error: 'Could not check',
};

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : null;

export function PolicyUpdateNote({ result }: { result: LenderResult }) {
  if (!result.updatedAfterPolicyChange) return null;
  const when = day(result.policyPublishedAt);
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <History className="size-3.5" />
      Updated after {result.lenderName} changed its policy{when ? ` on ${when}` : ''}.
    </p>
  );
}

export function EarlierResults({ result }: { result: LenderResult }) {
  if (!result.earlierResults.length) return null;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted-foreground">Earlier results ({result.earlierResults.length})</summary>
      <ul className="mt-2 space-y-1.5">
        {result.earlierResults.map((e) => (
          <li key={`${e.runId}`} className="flex flex-wrap gap-x-2 text-muted-foreground">
            <span className="tabular-nums">{day(e.runAsOf)}</span>
            <span className="font-medium text-foreground">{STATUS_LABEL[e.status]}</span>
            {e.status !== 'error' && <span className="tabular-nums">{e.fitScore} / 100</span>}
            <span>{e.summary}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
