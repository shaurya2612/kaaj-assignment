/**
 * The "What changed" tab (D-048, D-060): what this draft does differently from the policy now used for
 * matching, so a reviewer of a re-issued guide checks the few changes instead of every rule.
 */
import { Skeleton } from '@/components/ui/skeleton';
import type { Catalog } from '@/lib/catalog';
import type { Program } from '@/lib/api-types';
import { changeCount } from './change-words';
import { TabIntro } from './labels';
import { ProgramChanges } from './program-changes';
import { ChangedRules, RuleChanges } from './rule-changes';
import { useChanges } from './use-changes';

export function ChangesPanel({ versionId, programs, catalog }: { versionId: string; programs: Program[]; catalog: Catalog }) {
  const { diff, hasPublished, publishedNo, isLoading, isError, programName } = useChanges(versionId, programs);
  if (isError) return <p className="text-sm text-destructive">Couldn’t compare this draft with the published version. Try refreshing the page.</p>;
  if (isLoading) return <Skeleton className="h-24 w-full" />;
  if (!hasPublished || !diff) {
    return <TabIntro>This lender has no published policy yet, so there’s nothing to compare with. Every policy rule in this draft is new.</TabIntro>;
  }
  const shared = { vocab: catalog.vocab, programName };
  const same = diff.rules.unchanged;
  const sameWords = same ? ` The ${same} other policy ${same === 1 ? 'rule is' : 'rules are'} the same.` : '';
  if (changeCount(diff) === 0) {
    return <TabIntro>Nothing changed since version {publishedNo}, the one used for matching. All {same} policy rules are the same.</TabIntro>;
  }

  return (
    <div className="space-y-6">
      <TabIntro>
        What this draft does differently from version {publishedNo}, the one used for matching. Check each one.{sameWords}
      </TabIntro>
      <RuleChanges title="Policy rules added" rules={diff.rules.added} {...shared} />
      <ChangedRules changes={diff.rules.changed} {...shared} />
      <RuleChanges title="Policy rules removed" rules={diff.rules.removed} removed {...shared} />
      <ProgramChanges diff={diff.programs} vocab={catalog.vocab} />
    </div>
  );
}
