/** The bar at the bottom of "Review and publish" (D-096): what publishing does, then Publish. */
import { Loader2, Send } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import type { Version } from '@/lib/api-types';
import { lenderPaths } from '@/lib/paths';
import { useReviewActions } from '../use-review';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "52 policy rules will be published · 3 go in as read · 1 rejected rule is left out". */
export function publishWords(version: Version): string {
  const rejected = version.rules.filter((r) => r.reviewStatus === 'rejected').length;
  const pending = version.rules.filter((r) => r.reviewStatus === 'pending').length;
  return [
    `${plural(version.rules.length - rejected, 'policy rule', 'policy rules')} will be published`,
    pending && `${pending} ${pending === 1 ? 'goes' : 'go'} in as read`,
    rejected && `${plural(rejected, 'rejected rule is', 'rejected rules are')} left out`,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function PublishBar({ version, openClauses }: { version: Version; openClauses: number }) {
  const navigate = useNavigate();
  const { publish } = useReviewActions(version.id);
  const blocked = openClauses > 0;
  return (
    <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t bg-background/95 px-1 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <p className="mr-auto text-sm text-muted-foreground">
        {blocked ? `Decide on ${plural(openClauses, 'sentence', 'sentences')} before publishing.` : `${publishWords(version)}. It replaces the version used for matching.`}
      </p>
      <Button disabled={blocked || publish.isPending} onClick={() => publish.mutate(undefined, { onSuccess: () => navigate(lenderPaths.review(version.id)) })}>
        {publish.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        Publish version {version.versionNo}
      </Button>
    </div>
  );
}
