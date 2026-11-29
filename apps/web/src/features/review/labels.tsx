/**
 * Small headings that say what each part of a card is ("Policy rule", "Sentence from the policy"),
 * each with a one-line explanation behind an ⓘ, and the short intro at the top of each tab (D-057).
 */
import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

/** An ⓘ that explains the thing next to it, on hover or keyboard focus. */
export function Hint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" aria-label={`About ${label}`} className="rounded-full text-muted-foreground hover:text-foreground">
            <Info className="size-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-72 text-pretty">{children}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function SectionLabel({ children, hint }: { children: string; hint: string }) {
  return (
    <p className="flex items-center gap-1 text-[0.7rem] font-semibold tracking-wider text-muted-foreground uppercase">
      {children}
      <Hint label={children.toLowerCase()}>{hint}</Hint>
    </p>
  );
}

/** What a tab or list is for, in one line, at its top. */
export function TabIntro({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-2 rounded-md bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** The explanations, kept together so every card says the same thing. */
export const HINTS = {
  rule: 'What the system checks automatically, built from the lender’s sentence. This is what gets published.',
  ruleNow: 'The policy rule as it is now, after your change.',
  ruleBefore: 'The policy rule as the system first read it, before your change.',
  ruleAdded: 'The policy rule your decision added for this sentence.',
  sentence: 'The lender’s own words, quoted from their PDF. Use the page link to see it in context.',
  why: 'Why the system couldn’t turn this sentence into a policy rule on its own.',
  decision: 'What you decided to do with this sentence.',
  reviewerSource: 'A reviewer added this rule themselves, not from a sentence in the PDF. This is their note on where it comes from.',
} as const;
