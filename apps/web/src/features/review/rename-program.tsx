/** "Rename" on a draft's program: a small dialog with the name filled in (D-070). */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import type { Program } from '@/lib/api-types';
import { friendlyError } from '@/lib/friendly-error';
import { programNameProblem } from './program-name';

type Props = { program: Program; programs: Program[]; versionId: string };

export function RenameProgram({ program, programs, versionId }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(program.name);
  const queryClient = useQueryClient();
  const rename = useMutation({
    mutationFn: () => api.updateProgram(program.id, { name: name.trim() }),
    onSuccess: async () => {
      setOpen(false);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['version', versionId] }), queryClient.invalidateQueries({ queryKey: ['diff', versionId] })]);
    },
    onError: (err) => toast.error(friendlyError(err)),
  });
  const problem = programNameProblem(name, program, programs);
  const unchanged = name.trim() === program.name;

  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => (setName(program.name), setOpen(true))} aria-label={`Rename ${program.name}`}>
        <Pencil className="size-3.5" />
        Rename
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rename program</DialogTitle>
            <DialogDescription>The name reviewers and applicants see for “{program.name}”. Its policy rules stay as they are.</DialogDescription>
          </DialogHeader>
          <form id="rename-program" className="space-y-1.5" onSubmit={(e) => (e.preventDefault(), !problem && !unchanged && rename.mutate())}>
            <Label htmlFor="program-name">Program name</Label>
            <Input id="program-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            {problem && <p className="text-sm text-flag">{problem}</p>}
          </form>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="rename-program" disabled={!!problem || unchanged || rename.isPending}>
              Save name
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
