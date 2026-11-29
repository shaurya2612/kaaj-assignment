/** Choose the lender and the PDF, then start the extraction and go to its status page. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useLenders } from '@/features/lenders/use-lenders';
import { api, type LenderChoice } from '@/lib/api';
import { friendlyError } from '@/lib/friendly-error';
import { lenderPaths } from '@/lib/paths';
import { FileDrop } from './file-drop';
import { LenderPicker } from './lender-picker';

function lenderHint(lender: LenderChoice | null): string {
  if (!lender) return 'Optional. If you leave it empty, the name printed in the document is used.';
  if (lender.kind === 'new') return `${lender.name} will be added as a new lender.`;
  return `An update to ${lender.name}’s policy. You’ll see what changed from the current one.`;
}

export function UploadForm() {
  const [params] = useSearchParams();
  const presetId = params.get('lender');
  const preset = useLenders().data?.find((l) => l.id === presetId);
  const [picked, setPicked] = useState<LenderChoice | null | undefined>(undefined);
  const lender: LenderChoice | null = picked !== undefined ? picked : preset ? { kind: 'existing', id: preset.id, name: preset.name } : null;
  const [file, setFile] = useState<File | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const upload = useMutation({
    mutationFn: () => api.upload(file!, lender),
    onSuccess: (started) => {
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
      void queryClient.invalidateQueries({ queryKey: ['lenders'] });
      toast.success(started.duplicateDocument ? 'Reading this policy again' : 'Upload received. Reading the policy now.');
      navigate(lenderPaths.uploadStatus(started.documentId));
    },
  });
  const error = upload.error ? friendlyError(upload.error) : null;

  return (
    <form
      className="space-y-7"
      onSubmit={(e) => {
        e.preventDefault();
        if (file) upload.mutate();
      }}
    >
      <div className="space-y-2">
        <label htmlFor="lender" className="text-sm font-medium">
          Lender
        </label>
        <LenderPicker id="lender" value={lender} onChange={setPicked} />
        <p className="text-sm text-muted-foreground">{lenderHint(lender)}</p>
      </div>
      <div className="space-y-2">
        <span className="text-sm font-medium">Policy document</span>
        <FileDrop file={file} onChange={setFile} />
      </div>
      {error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={!file || upload.isPending} className="h-11 w-full sm:w-auto sm:px-6">
        {upload.isPending && <Loader2 className="size-4 animate-spin" />}
        {upload.isPending ? 'Uploading…' : 'Upload policy'}
      </Button>
    </form>
  );
}
