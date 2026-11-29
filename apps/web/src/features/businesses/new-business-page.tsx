/** Placeholder page for creating a business profile with core questions. */
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { businessPaths } from '@/lib/paths';

export function NewBusinessPage() {
  return (
    <div className="max-w-2xl space-y-8">
      <Link to={businessPaths.list} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        All businesses
      </Link>
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Add a business</h1>
        <p className="text-muted-foreground">
          Answer a few core questions once. The business’s profile is reused for every loan request you check.
        </p>
      </header>
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle>Profile form is coming next</CardTitle>
          <CardDescription>
            This screen will collect the core business and guarantor details once, then take you straight into starting a loan request.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link to={businessPaths.list}>Back to businesses</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
