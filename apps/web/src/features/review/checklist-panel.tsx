/**
 * The core-field checklist (D-013): the main questions every policy is checked for, and whether this
 * one covers each. "Not mentioned" is often right; "Unclear" needs the reviewer to look.
 */
import { CheckCircle2, CircleDashed, HelpCircle } from 'lucide-react';
import type { ChecklistItem } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { cn } from '@/lib/utils';
import { TabIntro } from './labels';

const STATUS = {
  ambiguous: { label: 'Unclear', icon: HelpCircle, tone: 'text-flag' },
  covered: { label: 'Covered', icon: CheckCircle2, tone: 'text-primary' },
  not_mentioned: { label: 'Not mentioned', icon: CircleDashed, tone: 'text-muted-foreground' },
} as const;
const ORDER: ChecklistItem['status'][] = ['ambiguous', 'covered', 'not_mentioned'];

export function ChecklistPanel({ items, catalog }: { items: ChecklistItem[]; catalog: Catalog }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">There’s no checklist for this version.</p>;
  const sorted = [...items].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  return (
    <div className="space-y-4">
      <TabIntro>
        The main questions every lender policy is checked for, and whether this policy has a rule for each. “Not mentioned” is fine when
        the lender has no such rule; check anything marked “Unclear”.
      </TabIntro>
      <ul className="divide-y rounded-lg border bg-card">
        {sorted.map((item) => {
          const s = STATUS[item.status];
          return (
            <li key={item.field} className="flex items-start gap-3 px-4 py-3">
              <s.icon className={cn('mt-0.5 size-4 shrink-0', s.tone)} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{catalog.field(item.field)?.label ?? item.field}</p>
                {item.note && <p className="text-sm text-muted-foreground">{catalog.humanize(item.note)}</p>}
              </div>
              <span className={cn('shrink-0 text-sm', s.tone)}>{s.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
