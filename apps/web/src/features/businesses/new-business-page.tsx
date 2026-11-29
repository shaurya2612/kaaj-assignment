/** Create a business with core profile questions only (D-030, D-080). */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { FieldFormList } from '@/components/field-form-list';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { businessApi } from '@/lib/business-api';
import { friendlyError } from '@/lib/friendly-error';
import { businessPaths } from '@/lib/paths';
import { extractFieldErrors } from './business-format';
import { businessKeys, useFormFields, useTaxonomy } from './use-businesses';

const SECTIONS = [
  { prefix: 'business.', title: 'Business details', description: 'Basic information about the company.' },
  { prefix: 'guarantor.', title: 'Personal guarantor', description: 'Credit score and credit history of the owner guaranteeing the loan.' },
  { prefix: 'credit.', title: 'Business credit', description: 'PayNet score and past business borrowing (leave PayNet blank if unknown).' },
] as const;

export function NewBusinessPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fieldsQuery = useFormFields({ scope: 'profile', tier: 'core' });
  const taxonomy = useTaxonomy();
  const [name, setName] = useState('');
  const [values, setValues] = useState<Record<string, unknown>>({});

  const create = useMutation({
    mutationFn: () => {
      const answers = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== null && v !== undefined && v !== ''));
      return businessApi.createBusiness({ name: name.trim(), answers });
    },
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: businessKeys.all });
      navigate(businessPaths.detail(created.id));
    },
  });

  const fieldErrors = extractFieldErrors(create.error);
  const fields = fieldsQuery.data ?? [];
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) create.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground"><Link to={businessPaths.list} className="hover:underline">Businesses</Link> / Add a business</p>
        <h1 className="text-3xl font-semibold tracking-tight">Add a business</h1>
        <p className="text-muted-foreground">Answer the core profile questions once. They are reused across every loan request for this business.</p>
      </header>

      {create.isError && (
        <Alert variant="destructive">
          <AlertDescription>{friendlyError(create.error)}</AlertDescription>
        </Alert>
      )}

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="text-base">Company name</CardTitle>
          <CardDescription>How this business appears in your list.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-w-md space-y-1.5">
            <Label htmlFor="business-name">Business name</Label>
            <Input id="business-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rivera Excavation" />
            {fieldErrors.name && <p className="text-xs text-destructive">{fieldErrors.name}</p>}
          </div>
        </CardContent>
      </Card>

      {fieldsQuery.isLoading && <Skeleton className="h-64 w-full" />}
      {fieldsQuery.isError && <p className="text-sm text-destructive">Couldn’t load the profile questions. Refresh the page to try again.</p>}

      {!fieldsQuery.isLoading &&
        SECTIONS.map(({ prefix, title, description }) => {
          const groupFields = fields.filter((f) => f.key.startsWith(prefix));
          if (!groupFields.length) return null;
          return (
            <Card key={prefix} className="shadow-none">
              <CardHeader><CardTitle className="text-base">{title}</CardTitle><CardDescription>{description}</CardDescription></CardHeader>
              <CardContent>
                <FieldFormList fields={groupFields} values={values} taxonomy={taxonomy.data} errors={fieldErrors} onChange={(k, v) => setValues((p) => ({ ...p, [k]: v }))} />
              </CardContent>
            </Card>
          );
        })}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={create.isPending || !name.trim()}>{create.isPending ? 'Saving…' : 'Save business'}</Button>
        <Button asChild variant="outline"><Link to={businessPaths.list}>Cancel</Link></Button>
      </div>
    </form>
  );
}
