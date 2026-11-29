/** Says which answers changed since the check the results came from, and offers to check again (D-086). */
import { RefreshCw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { Field } from '@/lib/api-types';

type AnswersChangedNoticeProps = {
  changed: readonly string[];
  fields: readonly Field[] | undefined;
  checking: boolean;
  onCheckAgain: () => void;
};

/** Plain labels for changed fields; anything without a label is counted, never shown as a key. */
export function changedLabels(changed: readonly string[], fields: readonly Field[] | undefined): string {
  const byKey = new Map((fields ?? []).map((f) => [f.key, f.label]));
  const labels = changed.map((k) => byKey.get(k)).filter((l): l is string => !!l);
  const unnamed = changed.length - labels.length;
  if (unnamed > 0) labels.push(unnamed === 1 ? 'one other answer' : `${unnamed} other answers`);
  if (labels.length <= 1) return labels.join('');
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}

export function AnswersChangedNotice({ changed, fields, checking, onCheckAgain }: AnswersChangedNoticeProps) {
  if (!changed.length) return null;
  return (
    <Alert className="border-flag/40 bg-flag-soft">
      <AlertTitle className="text-flag">Answers changed since the last check</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
        <span>{changedLabels(changed, fields)} changed after these results were worked out. Check lenders again to see current results.</span>
        <Button size="sm" onClick={onCheckAgain} disabled={checking}>
          <RefreshCw className="size-4" />
          {checking ? 'Checking…' : 'Check lenders again'}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
