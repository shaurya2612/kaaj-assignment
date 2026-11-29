/** Create a loan request with core deal questions and immediately check every published lender. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { FieldFormList } from '@/components/field-form-list';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { businessApi } from '@/lib/business-api';
import { friendlyError } from '@/lib/friendly-error';
import { businessPaths } from '@/lib/paths';
import { extractFieldErrors } from './business-format';
import { businessKeys, useBusiness, useFormFields, useTaxonomy } from './use-businesses';

export function NewApplicationPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const business = useBusiness(id);
  const fieldsQuery = useFormFields({ scope: 'deal', tier: 'core' });
  const taxonomy = useTaxonomy();

  const [values, setValues] = useState<Record<string, unknown>>({ 'deal.has_guarantor': true });

  const submit = useMutation({
    mutationFn: async () => {
      const cleaned = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== null && v !== undefined && v !== ''));
      const app = await businessApi.createApplication(id, cleaned);
      await businessApi.submitApplication(app.id);
      return app;
    },
    onSuccess: (app) => {
      void queryClient.invalidateQueries({ queryKey: businessKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: businessKeys.all });
      navigate(businessPaths.application(id, app.id));
    },
  });

  const fieldErrors = extractFieldErrors(submit.error);
  const combinedValues = { ...(business.data?.answers ?? {}), ...values };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">
          <Link to={businessPaths.list} className="hover:underline">Businesses</Link> /{' '}
          <Link to={businessPaths.detail(id)} className="hover:underline">{business.data?.name ?? 'Business'}</Link> / New loan request
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Start a loan request</h1>
        <p className="text-muted-foreground">
          Enter the core loan and equipment details. Clicking Check lenders checks every published lender in parallel.
        </p>
      </header>

      {submit.isError && (
        <Alert variant="destructive">
          <AlertDescription>{friendlyError(submit.error)}</AlertDescription>
        </Alert>
      )}

      {fieldsQuery.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-base">Loan and equipment details</CardTitle>
            <CardDescription>Only the core deal questions are asked up front.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldFormList
              fields={fieldsQuery.data ?? []}
              values={combinedValues}
              taxonomy={taxonomy.data}
              errors={fieldErrors}
              onChange={(k, v) => setValues((prev) => ({ ...prev, [k]: v }))}
            />
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={submit.isPending || fieldsQuery.isLoading}>
          {submit.isPending ? 'Checking lenders…' : 'Check lenders'}
        </Button>
        <Button asChild variant="outline">
          <Link to={businessPaths.detail(id)}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}
