/** On a published or replaced version: the way into changing the lender's policy (D-060). */
import { EditDraftButton } from '@/features/lenders/edit-draft-button';
import { useLenders } from '@/features/lenders/use-lenders';

export function LenderActions({ lenderId }: { lenderId: string }) {
  const lender = useLenders().data?.find((l) => l.id === lenderId);
  return lender ? <EditDraftButton lender={lender} variant="outline" /> : null;
}
