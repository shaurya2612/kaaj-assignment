/**
 * "Review and publish" for a draft (D-096): what needs a look first, the policy as one document with
 * its changes against the version used for matching, a program outline, and Publish at the bottom.
 */
import { useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { Version } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { changeCount } from '../change-words';
import { ChecklistPanel } from '../checklist-panel';
import { useChanges } from '../use-changes';
import { documentSections } from './document-lines';
import type { DocMode } from './fold-lines';
import { PolicyDocument } from './policy-document';
import { PolicyOutline } from './policy-outline';
import { publishable } from './policy-sections';
import { PublishBar } from './publish-bar';
import { PublishSummary } from './publish-summary';

const DOC_ID = 'policy-document';

export function PublishReview({ version, catalog, openClauses }: { version: Version; catalog: Catalog; openClauses: number }) {
  const changes = useChanges(version.id, version.programs);
  const [chosenMode, setMode] = useState<DocMode | null>(null);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const compared = changes.hasPublished && !!changes.diff;
  const mode: DocMode = chosenMode ?? (compared ? 'changes' : 'whole');
  const sections = documentSections(compared ? changes.diff! : null, publishable(version.rules), version.programs, changes.publishedPrograms);
  const showChanges = () => {
    setMode('changes');
    document.getElementById(DOC_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      <PublishSummary
        version={version}
        openClauses={openClauses}
        changes={changes.isLoading ? null : { hasPublished: compared, publishedNo: changes.publishedNo, count: compared ? changeCount(changes.diff!) : 0 }}
        checklistOpen={checklistOpen}
        onShowChanges={showChanges}
        onToggleChecklist={() => setChecklistOpen((o) => !o)}
      />
      {checklistOpen && <ChecklistPanel items={version.coreChecklist} catalog={catalog} />}
      {changes.isError && <p className="text-sm text-destructive">Couldn’t compare this draft with the published version, so the policy is shown without its changes. Try refreshing the page.</p>}

      <section id={DOC_ID} aria-label="The policy" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">The policy as it will be published</h3>
            <p className="text-sm text-muted-foreground">
              {compared ? `Marked against version ${changes.publishedNo}: + added, − removed. ` : ''}Each sentence links to its page in the PDF.
            </p>
          </div>
          {compared && (
            <ToggleGroup type="single" variant="outline" size="sm" value={mode} onValueChange={(v) => v && setMode(v as DocMode)} aria-label="Show">
              <ToggleGroupItem value="changes">Changes</ToggleGroupItem>
              <ToggleGroupItem value="whole">Whole policy</ToggleGroupItem>
            </ToggleGroup>
          )}
        </div>
        {changes.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <div className="grid gap-6 xl:grid-cols-[10rem_minmax(0,1fr)]">
            <div className="hidden xl:block">
              <div className="sticky top-24">
                <PolicyOutline sections={sections} showChanges={compared} />
              </div>
            </div>
            <PolicyDocument sections={sections} vocab={catalog.vocab} mode={mode} />
          </div>
        )}
      </section>
      <PublishBar version={version} openClauses={openClauses} />
    </div>
  );
}
