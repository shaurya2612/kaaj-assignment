/**
 * The way into changing a lender's policy. With a draft already in review it opens that draft, so two
 * drafts aren't edited side by side (D-060); otherwise it copies the published version into a new draft.
 */
import { FilePen, Loader2 } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import type { LenderSummary } from '@/lib/api-types';
import { lenderPaths } from '@/lib/paths';
import { draftState } from './draft-state';
import { useEditAsNewDraft } from './use-lenders';

export function EditDraftButton({ lender, variant = 'default' }: { lender: LenderSummary; variant?: 'default' | 'outline' }) {
  const edit = useEditAsNewDraft();
  const { published, openDraft } = draftState(lender);
  if (openDraft) {
    return (
      <Button asChild variant={variant}>
        <Link to={lenderPaths.review(openDraft.id)}>
          <FilePen className="size-4" />
          Continue draft {openDraft.versionNo}
        </Link>
      </Button>
    );
  }
  if (!published) return null;
  return (
    <Button variant={variant} onClick={() => edit.mutate(published.id)} disabled={edit.isPending}>
      {edit.isPending ? <Loader2 className="size-4 animate-spin" /> : <FilePen className="size-4" />}
      Edit as new draft
    </Button>
  );
}
