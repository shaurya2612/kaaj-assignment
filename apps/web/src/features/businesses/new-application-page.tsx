/** Create a loan request with core deal questions and immediately check every published lender. */
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { FieldFormList } from '@/components/field-form-list';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { friendlyError } from '@/lib/friendly-error';
import { businessPaths } from '@/lib/paths';
import { extractFieldErrors } from './business-format';
import { FormProblemsAlert } from './form-problems-alert';
import { profileGaps } from './profile-gaps';
import { useFormCheck } from './use-form-check';
import { useBusiness, useFormFields, useTaxonomy } from './use-businesses';
import { useCreateRequest } from './use-create-request';

export function NewApplicationPage() {
  const { id = '' } = useParams();
  const business = useBusiness(id);
  const fieldsQuery = useFormFields({ scope: 'deal', tier: 'core' });
  const profileFields = useFormFields({ scope: 'profile', tier: 'core' });
  const taxonomy = useTaxonomy();
  const [values, setValues] = useState<Record<string, unknown>>({ 'deal.has_guarantor': true });
  const formCheck = useFormCheck();

  const saved = business.data?.answers ?? {};
  const dealFields = fieldsQuery.data ?? [];
  // Core profile answers this business still lacks: asked here so the check can't stop on them (D-089).
  const gaps = profileGaps(profileFields.data ?? [], saved, values);

  const submit = useCreateRequest(id, gaps, dealFields);

  const fieldErrors = { ...extractFieldErrors(submit.error), ...formCheck.errors };
  const combinedValues = { ...saved, ...values };
  const onChange = (k: string, v: unknown) => {
    setValues((prev) => ({ ...prev, [k]: v }));
    formCheck.clear(k);
  };
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (formCheck.check([...gaps, ...dealFields], values, saved)) submit.mutate(values);
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">
          <Link to={businessPaths.list} className="hover:underline">Businesses</Link> /{' '}
          <Link to={businessPaths.detail(id)} className="hover:underline">{business.data?.name ?? 'Business'}</Link> / New loan request
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Start a loan request</h1>
        <p className="text-muted-foreground">Enter the core loan and equipment details. Clicking Check lenders checks every published lender in parallel.</p>
      </header>

      <FormProblemsAlert count={formCheck.count} />
      {submit.isError && (
        <Alert variant="destructive">
          <AlertDescription>{friendlyError(submit.error)}</AlertDescription>
        </Alert>
      )}

      {gaps.length > 0 && (
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-base">Still needed from the business profile</CardTitle>
            <CardDescription>Lenders need these before they can be checked. They’re saved to the business and reused on later loan requests.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldFormList fields={gaps} values={combinedValues} taxonomy={taxonomy.data} errors={fieldErrors} onChange={onChange} />
          </CardContent>
        </Card>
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
            <FieldFormList fields={dealFields} values={combinedValues} taxonomy={taxonomy.data} errors={fieldErrors} onChange={onChange} />
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={submit.isPending || fieldsQuery.isLoading}>{submit.isPending ? 'Checking lenders…' : 'Check lenders'}</Button>
        <Button asChild variant="outline"><Link to={businessPaths.detail(id)}>Cancel</Link></Button>
      </div>
    </form>
  );
}
