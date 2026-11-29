/**
 * The review page's tabs: the policy rules, the sentences that need a decision, the reviewer's own
 * decisions (D-054). `?tab=` opens one directly.
 */
import { useSearchParams } from 'react-router';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Version } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { ClauseList } from './clause-list';
import { decisionsOf } from './decisions';
import { DecisionsPanel } from './decisions-panel';
import { RuleList } from './rule-list';

const TABS = ['requirements', 'decisions', 'mine'] as const;

export function ReviewTabs({ version: v, catalog, openClauses }: { version: Version; catalog: Catalog; openClauses: number }) {
  const [params] = useSearchParams();
  const asked = params.get('tab');
  const readOnly = v.status !== 'draft';
  const shared = { catalog, versionId: v.id, readOnly, programs: v.programs };
  const decided = decisionsOf(v).count;
  const initial = TABS.find((t) => t === asked) ?? (openClauses ? 'decisions' : 'requirements');

  return (
    <Tabs defaultValue={initial}>
      <TabsList>
        <TabsTrigger value="requirements">Policy rules {v.rules.length}</TabsTrigger>
        <TabsTrigger value="decisions">
          Sentences without a rule {openClauses > 0 && <span className="ml-1 rounded-full bg-flag-soft px-1.5 text-flag">{openClauses}</span>}
        </TabsTrigger>
        <TabsTrigger value="mine">Your decisions {decided > 0 && decided}</TabsTrigger>
      </TabsList>
      <TabsContent value="requirements" className="mt-4">
        <RuleList rules={v.rules} documentId={v.sourceDocumentId} {...shared} />
      </TabsContent>
      <TabsContent value="decisions" className="mt-4">
        <ClauseList clauses={v.unmapped} documentId={v.sourceDocumentId} {...shared} />
      </TabsContent>
      <TabsContent value="mine" className="mt-4">
        <DecisionsPanel version={v} catalog={catalog} readOnly={readOnly} />
      </TabsContent>
    </Tabs>
  );
}
