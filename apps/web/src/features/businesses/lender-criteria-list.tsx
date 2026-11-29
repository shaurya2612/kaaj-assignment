/** Expandable per-criterion breakdown (with policy quotes) and lender notes on a match card. */
import { CheckCircle2, ChevronDown, ChevronUp, HelpCircle, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { LenderResult } from '@/lib/business-api-types';

function OutcomeIcon({ outcome }: { outcome: string }) {
  if (outcome === 'pass') return <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />;
  if (outcome === 'fail') return <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />;
  return <HelpCircle className="mt-0.5 size-4 shrink-0 text-flag" />;
}

export function LenderCriteriaList({ result }: { result: LenderResult }) {
  const [expanded, setExpanded] = useState(result.status === 'ineligible' || result.status === 'needs_info');
  const shown = result.criteria.filter((c) => c.outcome === 'pass' || c.outcome === 'fail' || c.outcome === 'unknown');

  return (
    <div className="space-y-4">
      {shown.length > 0 && (
        <div className="space-y-2">
          <Button type="button" variant="ghost" size="sm" className="-ml-2 h-8 px-2 text-xs text-muted-foreground" onClick={() => setExpanded((v) => !v)}>
            {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
            {expanded ? 'Hide criteria breakdown' : `Show criteria breakdown (${shown.length})`}
          </Button>
          {expanded && (
            <ul className="space-y-2.5 pt-1">
              {shown.map((c, i) => (
                <li key={`${c.field ?? c.operator}-${i}`} className="flex items-start gap-2.5 text-sm">
                  <OutcomeIcon outcome={c.outcome} />
                  <div className="space-y-0.5">
                    <p>{c.message}</p>
                    {c.source && <p className="text-xs text-muted-foreground">“{c.source.quote}” · p. {c.source.page}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {result.alsoAsks.length > 0 && (
        <div className="space-y-1 border-t pt-3">
          <p className="text-xs font-medium text-muted-foreground">The lender will also ask for</p>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            {result.alsoAsks.map((note, i) => (
              <li key={i}>{note.message}{note.source ? ` (p. ${note.source.page})` : ''}</li>
            ))}
          </ul>
        </div>
      )}

      {result.alsoNoted.length > 0 && (
        <div className="space-y-1 border-t pt-3">
          <p className="text-xs font-medium text-muted-foreground">Also noted by this lender (not checked by the system)</p>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            {result.alsoNoted.map((n, i) => (
              <li key={i}>“{n.quote}” (p. {n.page}) — {n.reason}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
