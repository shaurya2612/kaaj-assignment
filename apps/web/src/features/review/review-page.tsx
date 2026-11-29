/**
 * Reviewing a draft policy: the lender's PDF on the left, at the page being discussed; on the right,
 * the requirements, the sentences that need a decision, the reviewer's own decisions (D-054) and the
 * core checklist, then Publish.
 * A draft also shows what it changes since the published version (D-048). Published and archived
 * versions open read-only, with the way into a new draft (D-060).
 */
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api } from '@/lib/api';
import { friendlyError } from '@/lib/friendly-error';
import { lenderPaths } from '@/lib/paths';
import { ChangesTab } from './changes-tab';
import { ChecklistPanel } from './checklist-panel';
import { ClauseList } from './clause-list';
import { decisionsOf } from './decisions';
import { DecisionsPanel } from './decisions-panel';
import { PdfPageProvider, PdfPane } from './pdf-pane';
import { PublishButton } from './publish-button';
import { RuleList } from './rule-list';
import { useCatalog } from './use-review';
import { LenderActions } from './lender-actions';

const STATUS_WORD = { draft: 'Draft', published: 'Published', archived: 'Replaced by a newer version' } as const;

export function ReviewPage() {
  const { id = '' } = useParams();
  const version = useQuery({ queryKey: ['version', id], queryFn: () => api.version(id) });
  const { catalog, isError } = useCatalog(id);
  const [page, setPage] = useState(1);
  const pdf = useMemo(() => ({ page, showPage: setPage }), [page]);

  if (version.isError || isError) return <p className="text-sm text-destructive">{friendlyError(version.error)}</p>;
  if (!version.data || !catalog) return <Skeleton className="h-10 w-80" />;
  const v = version.data;
  const readOnly = v.status !== 'draft';
  const openClauses = v.unmapped.filter((c) => c.category === 'unmapped' && !c.resolution).length;
  const shared = { catalog, versionId: v.id, readOnly, programs: v.programs };
  const decided = decisionsOf(v).count;

  return (
    <PdfPageProvider value={pdf}>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="h-[60dvh] lg:sticky lg:top-20 lg:h-[calc(100dvh-7rem)]">
          <PdfPane documentId={v.sourceDocumentId} page={page} />
        </div>
        <div className="min-w-0 space-y-6">
          <Link to={lenderPaths.detail(v.lenderId)} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" />
            All versions of {v.lender.name}
          </Link>
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-balance">{v.lender.name}</h1>
              <p className="mt-1 flex items-center gap-2 text-muted-foreground">
                Version {v.versionNo}
                <Badge variant="secondary">{STATUS_WORD[v.status]}</Badge>
              </p>
            </div>
            {readOnly ? <LenderActions lenderId={v.lenderId} /> : <PublishButton version={v} openClauses={openClauses} />}
          </header>
          <Tabs defaultValue={openClauses ? 'decisions' : 'requirements'}>
            <TabsList>
              <TabsTrigger value="requirements">Policy rules {v.rules.length}</TabsTrigger>
              <TabsTrigger value="decisions">
                Sentences without a rule {openClauses > 0 && <span className="ml-1 rounded-full bg-flag-soft px-1.5 text-flag">{openClauses}</span>}
              </TabsTrigger>
              <TabsTrigger value="mine">Your decisions {decided > 0 && decided}</TabsTrigger>
              <TabsTrigger value="checklist">Checklist</TabsTrigger>
              {!readOnly && <ChangesTab.Trigger versionId={v.id} />}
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
            <TabsContent value="checklist" className="mt-4">
              <ChecklistPanel items={v.coreChecklist} catalog={catalog} />
            </TabsContent>
            {!readOnly && <ChangesTab.Content versionId={v.id} programs={v.programs} catalog={catalog} />}
          </Tabs>
        </div>
      </div>
    </PdfPageProvider>
  );
}
