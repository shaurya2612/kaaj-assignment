/** Business profile summary and list of loan requests, with a link to start a new request. */
import { ChevronRight, FileSpreadsheet, Plus } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { businessPaths } from '@/lib/paths';
import { applicationStatusLabel, formatAnswer, formatMoney, taxonomyLabel } from './business-format';
import { BusinessMoreQuestions } from './business-more-questions';
import { useBusiness, useFormFields, useTaxonomy } from './use-businesses';

export function BusinessDetailPage() {
  const { id = '' } = useParams();
  const business = useBusiness(id);
  const profileFields = useFormFields({ scope: 'profile' });
  const taxonomy = useTaxonomy();

  if (business.isLoading) return <Skeleton className="h-64 w-full" />;
  if (business.isError || !business.data) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-destructive">Couldn’t load this business. It may not exist or the server is unavailable.</p>
        <Button asChild variant="outline"><Link to={businessPaths.list}>Back to businesses</Link></Button>
      </div>
    );
  }

  const biz = business.data;
  const answered = (profileFields.data ?? []).filter((f) => biz.answers[f.key] !== undefined && biz.answers[f.key] !== null);
  const subtitle = [
    typeof biz.answers['business.state'] === 'string' ? biz.answers['business.state'] : null,
    typeof biz.answers['business.industry'] === 'string' ? taxonomyLabel(biz.answers['business.industry'], 'industry', taxonomy.data) : null,
  ].filter(Boolean).join(' · ') || 'Core profile saved';

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground"><Link to={businessPaths.list} className="hover:underline">Businesses</Link> / {biz.name}</p>
          <h1 className="text-3xl font-semibold tracking-tight">{biz.name}</h1>
          <p className="text-muted-foreground">{subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link to={businessPaths.edit(biz.id)}>Edit details</Link></Button>
          <Button asChild>
            <Link to={businessPaths.newApplication(biz.id)}><Plus className="size-4" />Start a loan request</Link>
          </Button>
        </div>
      </header>

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="text-base">Profile summary</CardTitle>
          <CardDescription>Answers saved once for this business and reused on every loan request.</CardDescription>
        </CardHeader>
        <CardContent>
          {answered.length === 0 ? (
            <p className="text-sm text-muted-foreground">No profile answers saved yet.</p>
          ) : (
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {answered.map((field) => (
                <div key={field.key} className="space-y-0.5">
                  <dt className="text-xs text-muted-foreground">{field.label}</dt>
                  <dd className="text-sm font-medium">{formatAnswer(field, biz.answers[field.key], taxonomy.data)}</dd>
                </div>
              ))}
            </dl>
          )}
        </CardContent>
      </Card>

      <BusinessMoreQuestions businessId={biz.id} answers={biz.answers} hasOpenRequests={biz.applications.some((a) => a.status === 'submitted')} taxonomy={taxonomy.data} />

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="text-base">Loan requests</CardTitle>
          <CardDescription>Each equipment financing request checked against published lenders.</CardDescription>
        </CardHeader>
        <CardContent>
          {biz.applications.length === 0 ? (
            <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              No loan requests yet. <Link to={businessPaths.newApplication(biz.id)} className="underline underline-offset-4">Start a loan request</Link> to check lenders.
            </p>
          ) : (
            <ul className="divide-y">
              {biz.applications.map((app) => (
                <li key={app.id}>
                  <Link to={businessPaths.application(biz.id, app.id)} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-3.5 transition-colors hover:bg-accent/60">
                    <FileSpreadsheet className="size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{formatMoney(app.amount)} · {taxonomyLabel(app.equipmentType, 'equipment', taxonomy.data)}</p>
                      <p className="text-xs text-muted-foreground">Created {new Date(app.createdAt).toLocaleDateString()}</p>
                    </div>
                    <Badge variant="secondary">{applicationStatusLabel(app.status)}</Badge>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
