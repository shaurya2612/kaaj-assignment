/** "Not needed": the reviewer says why a sentence needs no policy rule, kept with the policy (D-050). */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Props = { quote: string; saving: boolean; onClose: () => void; onSubmit: (note: string) => void };

export function DismissDialog({ quote, saving, onClose, onSubmit }: Props) {
  const [note, setNote] = useState('');
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark this sentence as not needed</DialogTitle>
          <DialogDescription>“{quote}”</DialogDescription>
        </DialogHeader>
        <form id="dismiss" className="space-y-1.5" onSubmit={(e) => (e.preventDefault(), note.trim() && onSubmit(note.trim()))}>
          <Label htmlFor="dismiss-note">Why doesn’t this need checking?</Label>
          <Textarea id="dismiss-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Already covered by the credit score rule." />
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="dismiss" disabled={!note.trim() || saving}>
            Mark as not needed
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
