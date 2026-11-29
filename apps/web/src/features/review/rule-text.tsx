/**
 * A policy rule as reviewers read it (D-044, D-057): its strictness as a pill (Required, Preferred,
 * Documents, Pricing, Underwriter review) with what each means, then what it checks and when.
 */
import { lookupGrid, ruleParts } from '@lender-match/core/browser';
import type { Rule } from '@lender-match/core';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { RenderVocabulary } from '@lender-match/core/browser';
import { cn } from '@/lib/utils';
import { HINTS, SectionLabel } from './labels';
import { isLookup, LookupView } from './lookup-view';

export const SEVERITY: Record<Rule['severity'], { label: string; meaning: string; tone: string }> = {
  hard: { label: 'Required', meaning: 'An application that doesn’t meet this isn’t eligible for this lender.', tone: 'bg-primary text-primary-foreground' },
  soft: { label: 'Preferred', meaning: 'Not meeting this lowers the fit score, but doesn’t rule the application out.', tone: 'border-primary/40 text-primary' },
  doc_requirement: { label: 'Documents', meaning: 'Documents to collect from the applicant. Never rules an application out.', tone: 'bg-secondary text-secondary-foreground' },
  pricing: { label: 'Pricing', meaning: 'Changes the rate. Never rules an application out.', tone: 'bg-secondary text-secondary-foreground' },
  manual_check: { label: 'Underwriter review', meaning: 'A person checks this; the system doesn’t decide it.', tone: 'bg-secondary text-secondary-foreground' },
};

export function SeverityPill({ severity }: { severity: Rule['severity'] }) {
  const s = SEVERITY[severity];
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="outline" tabIndex={0} className={cn('cursor-default border-transparent', s.tone)}>
            {s.label}
          </Badge>
        </TooltipTrigger>
        <TooltipContent className="max-w-72 text-pretty">
          {s.label}: {s.meaning}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

type Props = { rule: Rule; vocab: RenderVocabulary; programName?: string | null; muted?: boolean };

/** Pill, then "Guarantor credit score at least 700", then "when …" on its own line; a table rule shows its table. */
export function RuleText({ rule, vocab, programName, muted }: Props) {
  const { when } = ruleParts(rule, vocab);
  const body = isLookup(rule) ? lookupGrid(rule.field, rule.value, vocab).title : ruleParts(rule, vocab).body;
  return (
    <div className={cn('space-y-1', muted && 'opacity-75')}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <SeverityPill severity={rule.severity} />
        {programName && <Badge variant="secondary">{programName}</Badge>}
        <span className="font-medium text-pretty">{body}</span>
      </p>
      {when && <p className="text-sm text-muted-foreground">when {when}</p>}
      {isLookup(rule) && <LookupView rule={rule} vocab={vocab} className="mt-2" />}
    </div>
  );
}

/** The policy rule a form will add, shown before it's saved. */
export function RulePreview(props: Omit<Props, 'muted'>) {
  return (
    <div className="space-y-1.5 rounded-md bg-muted px-3 py-2" aria-label="Preview">
      <SectionLabel hint={HINTS.rule}>Policy rule</SectionLabel>
      <RuleText {...props} />
    </div>
  );
}
