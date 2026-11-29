/** Edit a loan request's answers, then check lenders again; reached from its page or from a check that stopped on missing answers. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { FieldFormList } from '@/components/field-form-list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { businessApi } from '@/lib/business-api';
import { friendlyError } from '@/lib/friendly-error';
import { businessPaths } from '@/lib/paths';
import { FormProblemsAlert } from './form-problems-alert';
import { businessKeys, useApplication, useFormFields, useTaxonomy } from './use-businesses';
import { changedAnswers, useEditAnswers } from './use-edit-answers';

export function EditApplicationPage() {
  const { id = '', appId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const app = useApplication(appId);
  const fieldsQuery = useFormFields({ scope: 'deal' });
  const taxonomy = useTaxonomy();
  const saved = app.data?.dealAnswers;
  const { values, onChange, formCheck } = useEditAnswers(saved, !!fieldsQuery.data);
  const fields = (fieldsQuery.data ?? []).filter((f) => f.tier === 'core' || (saved && saved[f.key] !== undefined));
  const back = businessPaths.application(id, appId);

  const save = useMutation({
    mutationFn: async () => {
      await businessApi.updateApplication(appId, changedAnswers(fields, saved ?? {}, values));
      await businessApi.submitApplication(appId);
    },
    onSuccess: () => {
      toast.success('Saved. Checking lenders again…');
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
      void queryClient.invalidateQueries({ queryKey: businessKeys.detail(id) });
      navigate(back);
    },
    onError: (err) => toast.error(friendlyError(err)),
  });

  if (app.isLoading || fieldsQuery.isLoading) return <Skeleton className="h-64 w-full" />;
  if (!app.data) return <p className="text-sm text-destructive">Couldn’t load this loan request. Go back and try again.</p>;
  if (app.data.status === 'withdrawn') {
    return <p className="text-sm text-muted-foreground">This loan request was withdrawn, so it can’t be changed. <Link to={businessPaths.newApplication(id)} className="underline">Start a new loan request</Link>.</p>;
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (formCheck.check(fields, values, app.data!.profileAnswers)) save.mutate();
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">
          <Link to={businessPaths.list} className="hover:underline">Businesses</Link> /{' '}
          <Link to={businessPaths.detail(id)} className="hover:underline">{app.data.businessName}</Link> /{' '}
          <Link to={back} className="hover:underline">Loan request</Link> / Edit
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Edit loan request</h1>
        <p className="text-muted-foreground">Saving checks every published lender again with these answers.</p>
      </header>
      <FormProblemsAlert count={formCheck.count} />
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="text-base">Loan and equipment details</CardTitle>
          <CardDescription>Business details are edited on the business’s own page.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldFormList fields={fields} values={{ ...app.data.profileAnswers, ...values }} taxonomy={taxonomy.data} errors={formCheck.errors} onChange={onChange} />
        </CardContent>
      </Card>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save and check lenders'}</Button>
        <Button asChild variant="outline"><Link to={back}>Cancel</Link></Button>
      </div>
    </form>
  );
}
