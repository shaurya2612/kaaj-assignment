/** Placeholder business directory until business profiles and matching results are wired in. */
import { ArrowRight, Building, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { businessPaths, lenderPaths } from '@/lib/paths';

export function BusinessesPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Businesses</h1>
        <p className="text-muted-foreground">
          Manage each business’s profile and check its loan requests against every published lender policy.
        </p>
      </header>
      <Card className="shadow-none">
        <CardHeader>
          <div className="mb-1 inline-flex size-9 items-center justify-center rounded-lg bg-accent text-primary">
            <Building className="size-4" />
          </div>
          <CardTitle>Business matching is coming next</CardTitle>
          <CardDescription className="max-w-[58ch]">
            Soon you’ll add a business with a few core questions, start a loan request, and see which published lenders fit and why.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to={businessPaths.create}>
              <Plus className="size-4" />
              Add a business
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to={lenderPaths.list}>
              Browse published lenders
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
