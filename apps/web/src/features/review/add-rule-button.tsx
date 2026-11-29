/** "Add a policy rule" for a rule that isn't from a sentence in the PDF; the reviewer says where it comes from (D-059). */
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Program } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { NewRuleDialog } from './new-rule-dialog';
import { useAddRule } from './use-add-rule';

type Props = { versionId: string; documentId: string | null; programs: Program[]; catalog: Catalog };

export function AddRuleButton({ versionId, documentId, programs, catalog }: Props) {
  const [open, setOpen] = useState(false);
  const adding = useAddRule({ versionId, documentId, clause: null, onDone: () => setOpen(false) });
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Plus className="size-4" />
        Add a policy rule
      </Button>
      {open && (
        <NewRuleDialog
          clause={null}
          programs={programs}
          catalog={catalog}
          saving={adding.saving}
          check={adding.check}
          onClose={() => (adding.reset(), setOpen(false))}
          onSubmit={(form) => adding.submit(form)}
        />
      )}
    </>
  );
}
