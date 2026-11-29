/** Edit a business's name and profile answers; reached from the business page or from a check that stopped on missing answers. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { businessApi } from '@/lib/business-api';
import { friendlyError } from '@/lib/friendly-error';
import { businessPaths } from '@/lib/paths';
import { FormProblemsAlert } from './form-problems-alert';
import { ProfileSections } from './profile-sections';
import { businessKeys, useBusiness, useFormFields, useTaxonomy } from './use-businesses';
import { changedAnswers, useEditAnswers } from './use-edit-answers';

export function EditBusinessPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const business = useBusiness(id);
  const fieldsQuery = useFormFields({ scope: 'profile' });
  const taxonomy = useTaxonomy();
  const saved = business.data?.answers;
  const { values, onChange, formCheck, from, check } = useEditAnswers(saved, !!fieldsQuery.data);
  const [name, setName] = useState<string | null>(null);
  // Core questions, plus any extra ones already answered so they can be changed too.
  const fields = (fieldsQuery.data ?? []).filter((f) => f.tier === 'core' || (saved && saved[f.key] !== undefined));
  const back = from ?? businessPaths.detail(id);

  const save = useMutation({
    mutationFn: async () => {
      await businessApi.updateBusiness(id, { name: (name ?? business.data!.name).trim(), answers: changedAnswers(fields, saved ?? {}, values) });
      if (check) await businessApi.submitApplication(check);
    },
    onSuccess: () => {
      toast.success(check ? 'Saved. Checking lenders again…' : 'Business details saved.');
      void queryClient.invalidateQueries({ queryKey: businessKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
      navigate(back);
    },
    onError: (err) => toast.error(friendlyError(err)),
  });

  if (business.isLoading || fieldsQuery.isLoading) return <Skeleton className="h-64 w-full" />;
  if (!business.data) return <p className="text-sm text-destructive">Couldn’t load this business. Go back and try again.</p>;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (formCheck.check(fields, values) && (name ?? business.data!.name).trim()) save.mutate();
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">
          <Link to={businessPaths.list} className="hover:underline">Businesses</Link> /{' '}
          <Link to={businessPaths.detail(id)} className="hover:underline">{business.data.name}</Link> / Edit details
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Edit business details</h1>
        <p className="text-muted-foreground">These answers are used on every loan request for this business.</p>
      </header>
      <FormProblemsAlert count={formCheck.count} />
      <Card className="shadow-none">
        <CardHeader><CardTitle className="text-base">Company name</CardTitle></CardHeader>
        <CardContent className="max-w-md space-y-1.5">
          <Label htmlFor="business-name">Business name</Label>
          <Input id="business-name" value={name ?? business.data.name} onChange={(e) => setName(e.target.value)} />
          {name !== null && !name.trim() && <p className="text-xs text-destructive">Enter the business’s name.</p>}
        </CardContent>
      </Card>
      <ProfileSections fields={fields} values={values} taxonomy={taxonomy.data} errors={formCheck.errors} onChange={onChange} />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : check ? 'Save and check lenders' : 'Save changes'}</Button>
        <Button asChild variant="outline"><Link to={back}>Cancel</Link></Button>
      </div>
    </form>
  );
}
