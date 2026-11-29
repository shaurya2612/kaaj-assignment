/** Withdraw a loan request: it stops being checked, including when lenders change their policies (D-084). */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { businessApi } from '@/lib/business-api';
import { friendlyError } from '@/lib/friendly-error';
import { businessKeys } from './use-businesses';

export function WithdrawRequestButton({ applicationId, businessId }: { applicationId: string; businessId: string }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const withdraw = useMutation({
    mutationFn: () => businessApi.withdrawApplication(applicationId),
    onSuccess: () => {
      setOpen(false);
      toast.success('Loan request withdrawn. Its results stay here for reference.');
      for (const key of [businessKeys.application(applicationId), businessKeys.results(applicationId), businessKeys.detail(businessId), businessKeys.all]) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
    onError: (err) => toast.error(friendlyError(err)),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="text-muted-foreground">Withdraw</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Withdraw this loan request?</DialogTitle>
          <DialogDescription>
            It won’t be checked again, even when a lender changes its policy, and it can’t be reopened. Its results stay on this page for reference.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild><Button variant="outline">Keep it</Button></DialogClose>
          <Button variant="destructive" onClick={() => withdraw.mutate()} disabled={withdraw.isPending}>
            {withdraw.isPending ? 'Withdrawing…' : 'Withdraw loan request'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
