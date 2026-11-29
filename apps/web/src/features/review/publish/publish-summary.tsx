/**
 * "Before you publish" (D-096): rules that contradict each other (D-097), what changed, the checklist,
 * rules not reviewed yet, and sentences still to decide, each with where to look. Only open sentences
 * block publishing.
 */
import { CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import type { Version } from '@/lib/api-types';
import { lenderPaths } from '@/lib/paths';
import { cn } from '@/lib/utils';
import { contradicts } from '../rule-parts';

type Tone = 'done' | 'attention' | 'info';

function SummaryCard({ title, detail, tone, children }: { title: string; detail: string; tone: Tone; children?: React.ReactNode }) {
  return (
    <div className={cn('flex flex-col gap-1 rounded-lg border bg-card p-3', tone === 'attention' && 'border-flag/50 bg-flag-soft')}>
      <p className={cn('flex items-center gap-1.5 font-medium', tone === 'attention' && 'text-flag')}>
        {tone === 'done' && <CheckCircle2 aria-hidden className="size-4 text-primary" />}
        {title}
      </p>
      <p className="text-sm text-muted-foreground">{detail}</p>
      {children && <div className="mt-auto pt-1">{children}</div>}
    </div>
  );
}

type Props = {
  version: Version;
  openClauses: number;
  changes: { hasPublished: boolean; publishedNo: number | null; count: number } | null;
  checklistOpen: boolean;
  onShowChanges: () => void;
  onToggleChecklist: () => void;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function PublishSummary({ version, openClauses, changes, checklistOpen, onShowChanges, onToggleChecklist }: Props) {
  const unclear = version.coreChecklist.filter((i) => i.status === 'ambiguous').length;
  const pending = version.rules.filter((r) => r.reviewStatus === 'pending').length;
  const rules = version.rules.filter((r) => r.reviewStatus !== 'rejected').length;
  const clashing = version.rules.filter((r) => r.reviewStatus !== 'rejected' && contradicts(r)).length;
  const link = (label: string, query: string) => (
    <Button asChild variant="link" size="sm" className="h-auto p-0">
      <Link to={`${lenderPaths.review(version.id)}?${query}`}>{label}</Link>
    </Button>
  );

  return (
    <section aria-label="Before you publish" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {clashing > 0 && (
        <SummaryCard title={plural(clashing, 'rule contradicts another', 'rules contradict each other')} detail="No deal can meet both rules of a pair, so those programs turn everyone down. Fix or reject one of each pair." tone="attention">
          {link('Look at them', 'tab=requirements&show=flagged')}
        </SummaryCard>
      )}
      {changes === null ? (
        <SummaryCard title="What changed" detail="Comparing with the version used for matching…" tone="info" />
      ) : changes.hasPublished ? (
        <SummaryCard title={changes.count ? plural(changes.count, 'change', 'changes') : 'No changes'} detail={`Since version ${changes.publishedNo}, the one used for matching.`} tone={changes.count ? 'info' : 'done'}>
          {changes.count > 0 && <Button variant="link" size="sm" className="h-auto p-0" onClick={onShowChanges}>Read the changes</Button>}
        </SummaryCard>
      ) : (
        <SummaryCard title="First version" detail={`Nothing is published yet, so all ${plural(rules, 'policy rule', 'policy rules')} are new.`} tone="info" />
      )}
      <SummaryCard title={unclear ? plural(unclear, 'unclear checklist item', 'unclear checklist items') : 'Checklist covered'} detail="The main questions every policy is checked for." tone={unclear ? 'attention' : 'done'}>
        <Button variant="link" size="sm" className="h-auto p-0" aria-expanded={checklistOpen} onClick={onToggleChecklist}>
          {checklistOpen ? 'Hide the checklist' : 'Show the checklist'}
        </Button>
      </SummaryCard>
      <SummaryCard title={pending ? plural(pending, 'rule not reviewed', 'rules not reviewed') : 'Every rule reviewed'} detail={pending ? 'They go in as read. You can still review them first.' : 'Approved, edited or rejected.'} tone={pending ? 'info' : 'done'}>
        {pending > 0 && link('Review them', 'tab=requirements')}
      </SummaryCard>
      <SummaryCard title={openClauses ? plural(openClauses, 'sentence to decide', 'sentences to decide') : 'No sentences to decide'} detail={openClauses ? 'Publishing waits for these.' : 'Every sentence has a rule or a decision.'} tone={openClauses ? 'attention' : 'done'}>
        {openClauses > 0 && link('Decide on them', 'tab=decisions')}
      </SummaryCard>
    </section>
  );
}
