/** The review page's "What changed" tab: its trigger with the number of changes, and its content. */
import { TabsContent, TabsTrigger } from '@/components/ui/tabs';
import type { Program } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { ChangesPanel } from './changes-panel';
import { changeCount } from './change-words';
import { useDiff } from './use-changes';

function Trigger({ versionId }: { versionId: string }) {
  const diff = useDiff(versionId).data?.diff;
  const count = diff ? changeCount(diff) : 0;
  return <TabsTrigger value="changes">What changed {count > 0 && count}</TabsTrigger>;
}

function Content(props: { versionId: string; programs: Program[]; catalog: Catalog }) {
  return (
    <TabsContent value="changes" className="mt-4">
      <ChangesPanel {...props} />
    </TabsContent>
  );
}

export const ChangesTab = { Trigger, Content };
