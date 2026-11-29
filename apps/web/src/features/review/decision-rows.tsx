/**
 * One decision in "Your decisions" (D-054), in labelled parts (D-057): the policy rule now and before
 * a change, or the decision on a sentence and the policy rule it added, always with the sentence from
 * the policy, and how to undo it.
 */
import type { Rule } from '@lender-match/core';
import { Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { ReviewRule } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import type { DecidedSentence } from './decisions';
import { HINTS, SectionLabel } from './labels';
import { RuleSource } from './pdf-pane';
import { RuleText } from './rule-text';

type RowProps = { catalog: Catalog; programName: (key: string | null) => string | undefined; readOnly: boolean; busy: boolean };
type Undo = { label: string; run: () => void };

function Part({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <SectionLabel hint={hint}>{label}</SectionLabel>
      {children}
    </div>
  );
}

type RowFrame = { children: ReactNode; source: ReviewRule['source']; reviewerSource?: string | null; undo?: Undo; readOnly: boolean; busy: boolean };

function Row({ children, source, reviewerSource, undo, readOnly, busy }: RowFrame) {
  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      {children}
      <RuleSource rule={{ source, reviewerSource }} />
      {undo && !readOnly && (
        <Button size="sm" variant="ghost" onClick={undo.run} disabled={busy}>
          <Undo2 className="size-4" />
          {undo.label}
        </Button>
      )}
    </div>
  );
}

const text = (rule: Rule, { catalog, programName }: RowProps, muted = false) => (
  <RuleText rule={rule} vocab={catalog.vocab} programName={programName(rule.program)} muted={muted} />
);

export function ChangedRow({ rule, onPutBack, ...props }: RowProps & { rule: ReviewRule; onPutBack: () => void }) {
  return (
    <Row source={rule.source} undo={rule.original ? { label: 'Put it back', run: onPutBack } : undefined} {...props}>
      <Part label="Policy rule now" hint={HINTS.ruleNow}>
        {text(rule, props)}
      </Part>
      <Part label="Policy rule before your change" hint={HINTS.ruleBefore}>
        {rule.original ? text(rule.original, props, true) : <p className="text-sm text-muted-foreground">The earlier version wasn’t kept.</p>}
      </Part>
    </Row>
  );
}

const OUTCOME = { manual_check: 'An underwriter checks it', dismissed: 'Not needed', new_field: 'Turned into a policy rule' } as const;

export function SentenceRow({ decided, onUndo, ...props }: RowProps & { decided: DecidedSentence; onUndo: () => void }) {
  const { clause, rule } = decided;
  const newQuestion = rule?.field ? props.catalog.field(rule.field) : undefined;
  return (
    <Row source={clause.source} undo={{ label: 'Undo this decision', run: onUndo }} {...props}>
      <Part label="Your decision" hint={HINTS.decision}>
        <p className="font-medium">{OUTCOME[clause.resolution!]}</p>
        {clause.resolutionNote && <p className="text-sm text-muted-foreground">Reason: {clause.resolutionNote}</p>}
      </Part>
      {rule && clause.resolution === 'new_field' && (
        <Part label="Policy rule added" hint={HINTS.ruleAdded}>
          {text(rule, props)}
          {newQuestion?.status === 'provisional' && (
            <p className="text-sm text-muted-foreground">
              “{newQuestion.label}” is a new question. Only this draft uses it until you publish; undoing this decision removes it.
            </p>
          )}
        </Part>
      )}
    </Row>
  );
}

/** Approved, rejected, or added by the reviewer (undo removes an added rule, D-059). */
export function StatusRow({ rule, onUndo, ...props }: RowProps & { rule: ReviewRule; onUndo: () => void }) {
  const undo = { label: rule.reviewerSource ? 'Remove this rule' : 'Undo', run: onUndo };
  return (
    <Row source={rule.source} reviewerSource={rule.reviewerSource} undo={undo} {...props}>
      <Part label="Policy rule" hint={HINTS.rule}>
        {text(rule, props)}
      </Part>
    </Row>
  );
}

export type { RowProps };
