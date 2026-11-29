/** Groups lender match results into Eligible, Needs more information, Not eligible, and Could not check. */
import type { ReactNode } from 'react';
import type { LenderResult } from '@/lib/business-api-types';
import { LenderResultCard } from './lender-result-card';

const GROUPS: { status: LenderResult['status']; title: string; subtitle: string }[] = [
  { status: 'eligible', title: 'Eligible', subtitle: 'Lenders whose required criteria are met, ranked by fit score.' },
  { status: 'needs_info', title: 'Needs more information', subtitle: 'Lenders waiting on one or more unanswered questions.' },
  { status: 'ineligible', title: 'Not eligible', subtitle: 'Lenders where one or more required criteria were not met.' },
  { status: 'error', title: 'Could not check', subtitle: 'We couldn’t finish checking these lenders after several tries. Check lenders again to retry.' },
];

type ResultGroupsProps = {
  results: readonly LenderResult[];
  renderBanner?: (result: LenderResult) => ReactNode;
  renderAction?: (result: LenderResult) => ReactNode;
  renderFooter?: (result: LenderResult) => ReactNode;
};

export function ResultGroups({ results, renderBanner, renderAction, renderFooter }: ResultGroupsProps) {
  return (
    <div className="space-y-8">
      {GROUPS.map(({ status, title, subtitle }) => {
        const items = results.filter((r) => r.status === status);
        if (!items.length) return null;
        return (
          <section key={status} aria-label={title} className="space-y-4">
            <div className="space-y-0.5">
              <h2 className="text-lg font-semibold tracking-tight">{title} ({items.length})</h2>
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            </div>
            <div className="space-y-4">
              {items.map((item) => (
                <LenderResultCard
                  key={item.lenderId}
                  result={item}
                  banner={renderBanner?.(item)}
                  action={renderAction?.(item)}
                  footer={renderFooter?.(item)}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
