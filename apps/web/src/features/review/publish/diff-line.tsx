/**
 * One rule in the policy document (D-096): its plain sentence, its table if it has one, and, against
 * the version used for matching, a + (added, green tint), a − (removed, struck through), or for a
 * changed rule its old sentence above the new one with the changed words highlighted.
 */
import { ruleSentence, type RenderVocabulary } from '@lender-match/core/browser';
import type { Rule } from '@lender-match/core';
import { cn } from '@/lib/utils';
import { changedCells, isLookup, LookupView } from '../lookup-view';
import { PageLink } from '../pdf-pane';
import type { DiffLine } from './document-lines';
import { wordDiff, type WordPart } from './word-diff';

const ROW = {
  same: { mark: ' ', said: '', tone: '' },
  added: { mark: '+', said: 'Added: ', tone: 'bg-success-soft' },
  removed: { mark: '−', said: 'Removed: ', tone: 'bg-muted text-muted-foreground line-through' },
} as const;

function Row({ kind, page, children }: { kind: keyof typeof ROW; page?: number; children: React.ReactNode }) {
  const r = ROW[kind];
  return (
    <li className={cn('grid grid-cols-[1.25rem_minmax(0,1fr)] gap-1 rounded-sm px-2 py-1 text-sm text-pretty', r.tone)}>
      <span aria-hidden className="font-mono text-muted-foreground select-none">{r.mark}</span>
      <span>
        {r.said && <span className="sr-only">{r.said}</span>}
        {children}
        {page !== undefined && <PageLink page={page} className="ml-1 align-baseline no-underline" />}
      </span>
    </li>
  );
}

const Words = ({ parts }: { parts: WordPart[] }) =>
  parts.map((p, i) => (
    <span key={i} className={cn(p.op === 'added' && 'rounded-sm bg-primary/15 font-semibold', p.op === 'removed' && 'rounded-sm bg-foreground/10')}>
      {p.text}
    </span>
  ));

/** A table rule's table inside a line; `inline-block` keeps a removed line's strike-through off the cells. */
const Table = ({ rule, vocab, highlight }: { rule: Rule; vocab: RenderVocabulary; highlight?: Set<string> }) =>
  isLookup(rule) ? <LookupView rule={rule} vocab={vocab} highlight={highlight} className="my-1.5 inline-block w-full align-top" /> : null;

export function DiffLineRow({ line, vocab }: { line: DiffLine; vocab: RenderVocabulary }) {
  if (line.kind !== 'changed') {
    return (
      <Row kind={line.kind} page={line.kind === 'removed' ? undefined : line.rule.source?.page}>
        {ruleSentence(line.rule, vocab)}
        <Table rule={line.rule} vocab={vocab} />
      </Row>
    );
  }
  const words = wordDiff(ruleSentence(line.before, vocab), ruleSentence(line.after, vocab));
  const cells = isLookup(line.before) && isLookup(line.after) ? changedCells(line.before, line.after, vocab) : undefined;
  return (
    <>
      <Row kind="removed">
        <Words parts={words.before} />
        <Table rule={line.before} vocab={vocab} />
      </Row>
      <Row kind="added" page={line.after.source?.page}>
        <Words parts={words.after} />
        <Table rule={line.after} vocab={vocab} highlight={cells} />
      </Row>
    </>
  );
}
