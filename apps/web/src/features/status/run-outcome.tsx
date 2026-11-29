/**
 * What the reviewer gets at the end: a short account of the draft in plain words, or, if the policy
 * didn't finish, what went wrong, a way to try again, and the technical detail tucked away.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Loader2, RotateCw } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api, type Run } from '@/lib/api';
import { friendlyError, friendlyFailure } from '@/lib/friendly-error';
import { lenderPaths } from '@/lib/paths';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function DraftSummary({ versionId }: { versionId: string }) {
  const version = useQuery({ queryKey: ['version', versionId], queryFn: () => api.version(versionId) });
  if (version.isLoading) return <Skeleton className="h-24 w-full" />;
  if (!version.data) return <p className="text-sm text-destructive">Couldn’t load the draft. Try refreshing the page.</p>;
  const v = version.data;
  const flagged = v.rules.filter((r) => r.flags.length).length;
  const open = v.unmapped.filter((c) => c.category === 'unmapped' && !c.resolution).length;
  const facts = [
    { value: v.rules.length, text: v.rules.length === 1 ? 'policy rule found' : 'policy rules found' },
    { value: flagged, text: 'flagged by checks', tone: flagged ? 'text-flag' : '' },
    { value: open, text: open === 1 ? 'sentence without a rule' : 'sentences without a rule', tone: open ? 'text-flag' : '' },
  ];
  return (
    <Card className="gap-4 bg-success-soft/50 shadow-none">
      <CardHeader>
        <CardTitle>
          {v.status === 'draft' ? `Draft ${v.versionNo} is ready` : `Version ${v.versionNo} is ${v.status === 'published' ? 'published' : 'replaced by a newer one'}`}
          {v.programs.length ? `, with ${plural(v.programs.length, 'program', 'programs')}` : ''}.
        </CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 sm:grid-cols-3">
          {facts.map((f) => (
            // The number reads first on screen; the label stays first for screen readers.
            <div key={f.text} className="flex flex-col-reverse">
              <dt className="text-sm text-muted-foreground">{f.text}</dt>
              <dd className={`text-2xl font-semibold tabular-nums ${f.tone ?? ''}`}>{f.value}</dd>
            </div>
          ))}
        </dl>
        <Button asChild className="mt-6">
          <Link to={lenderPaths.review(versionId)}>
            {v.status === 'draft' ? 'Review the draft' : 'Open the policy'}
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

export function FailurePanel({ run, documentId }: { run: Run; documentId: string }) {
  const queryClient = useQueryClient();
  const retry = useMutation({
    mutationFn: () => api.retry(documentId),
    onSuccess: () => {
      toast.success('Reading the policy again');
      void queryClient.invalidateQueries({ queryKey: ['document', documentId] });
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
    onError: (err) => toast.error(friendlyError(err)),
  });
  return (
    <Alert variant="destructive" className="border-destructive/30 bg-destructive/5 px-5 py-5 sm:px-6">
      <AlertTitle className="text-base text-foreground">This policy didn’t finish reading.</AlertTitle>
      <AlertDescription className="max-w-[60ch] text-muted-foreground">
        <p className="text-foreground/80">{friendlyFailure(run.error)}</p>
        <Button className="mt-3" onClick={() => retry.mutate()} disabled={retry.isPending}>
          {retry.isPending ? <Loader2 className="size-4 animate-spin" /> : <RotateCw className="size-4" />}
          Try again
        </Button>
        {run.error && (
          <details className="mt-3 w-full">
            <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Details for support</summary>
            <p className="mt-2 rounded-md bg-muted px-3 py-2 text-xs break-words whitespace-pre-wrap text-muted-foreground">{run.error}</p>
          </details>
        )}
      </AlertDescription>
    </Alert>
  );
}
