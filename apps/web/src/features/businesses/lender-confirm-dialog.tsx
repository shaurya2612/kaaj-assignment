/** "Answer N questions to confirm": one lender's follow-up questions in a dialog (D-015). */
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import type { Taxonomy } from '@/lib/api-types';
import { businessApi } from '@/lib/business-api';
import type { LenderResult } from '@/lib/business-api-types';
import { QuestionForm } from './question-form';
import { useSaveFollowUps } from './use-follow-ups';

type LenderConfirmDialogProps = {
  applicationId: string;
  result: LenderResult;
  saved: Readonly<Record<string, unknown>>;
  taxonomy?: Taxonomy;
};

/** The button text: how many answers stand between this lender and a decision or a better program. */
export function confirmLabel(result: Pick<LenderResult, 'status' | 'pendingBetter' | 'missingFields'>): string {
  const n = result.missingFields.length || result.pendingBetter?.missingFields.length || 0;
  const what = n ? `Answer ${n} ${n === 1 ? 'question' : 'questions'}` : 'Answer questions';
  return result.status === 'needs_info' ? `${what} to confirm` : `${what} for ${result.pendingBetter?.name ?? 'a better program'}`;
}

export function LenderConfirmDialog({ applicationId, result, saved, taxonomy }: LenderConfirmDialogProps) {
  const [open, setOpen] = useState(false);
  const questions = useQuery({
    queryKey: ['applications', applicationId, 'lenders', result.lenderId, 'questions'],
    queryFn: () => businessApi.getLenderQuestions(applicationId, result.lenderId),
    enabled: open,
  });
  const save = useSaveFollowUps(applicationId, () => setOpen(false));
  const offered = (questions.data?.questions ?? [])
    .filter((q) => q.definition)
    .map((q) => ({ field: q.definition!, note: q.hard ? `Needed for ${q.unlocksProgram}` : `Helps with ${q.unlocksProgram}` }));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">{confirmLabel(result)}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{result.lenderName}: a few more answers</DialogTitle>
          <DialogDescription>Saving re-checks only the lenders these answers affect.</DialogDescription>
        </DialogHeader>
        {questions.isLoading && <Skeleton className="h-32 w-full" />}
        {questions.isError && <p className="text-sm text-destructive">Couldn’t load the questions. Close this and try again.</p>}
        {questions.data && !offered.length && (
          <p className="text-sm text-muted-foreground">There’s nothing more to ask for this lender. Check lenders again to refresh its answer.</p>
        )}
        {offered.length > 0 && (
          <QuestionForm questions={offered} saved={saved} taxonomy={taxonomy} saving={save.isPending} submitLabel="Save and check again" onSubmit={(a) => save.mutate(a)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
