/**
 * Publish the draft (D-050). Blocked, with the reason, while sentences wait for a decision. The
 * confirmation says what publishing does: unreviewed requirements go in as they are, rejected ones
 * are left out, and any earlier published version is replaced.
 */
import { Loader2, Send } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Version } from '@/lib/api-types';
import { useReviewActions } from './use-review';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function PublishButton({ version, openClauses }: { version: Version; openClauses: number }) {
  const [confirming, setConfirming] = useState(false);
  const { publish } = useReviewActions(version.id);
  const pending = version.rules.filter((r) => r.reviewStatus === 'pending').length;
  const rejected = version.rules.filter((r) => r.reviewStatus === 'rejected').length;

  return (
    <div className="flex flex-col items-end gap-1">
      <Button onClick={() => setConfirming(true)} disabled={openClauses > 0}>
        <Send className="size-4" />
        Publish
      </Button>
      {openClauses > 0 && (
        <p className="text-xs text-muted-foreground">Decide on {plural(openClauses, 'sentence', 'sentences')} first</p>
      )}
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish draft {version.versionNo}?</DialogTitle>
            <DialogDescription>It becomes {version.lender.name}’s policy for matching, replacing any version published before.</DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>{plural(version.rules.length - rejected, 'policy rule', 'policy rules')} will be published.</li>
            {pending > 0 && <li>{plural(pending, 'policy rule you haven’t reviewed goes', 'policy rules you haven’t reviewed go')} in as read.</li>}
            {rejected > 0 && <li>{plural(rejected, 'rejected policy rule is', 'rejected policy rules are')} left out.</li>}
            <li>Everything you changed or decided is listed under “Your decisions”.</li>
          </ul>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Not yet
            </Button>
            <Button onClick={() => publish.mutate(undefined, { onSuccess: () => setConfirming(false) })} disabled={publish.isPending}>
              {publish.isPending && <Loader2 className="size-4 animate-spin" />}
              Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
