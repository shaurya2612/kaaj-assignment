/** Hero section for the landing page with both portal entry points and a static match preview. */
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { businessPaths, lenderPaths } from '@/lib/paths';

const PORTALS = [
  {
    to: businessPaths.list,
    title: 'Business portal',
    description: 'Check businesses against lenders',
    tone: 'bg-primary text-primary-foreground hover:bg-primary/95',
    subTone: 'text-primary-foreground/80',
  },
  {
    to: lenderPaths.list,
    title: 'Lender portal',
    description: 'Manage lender policies',
    tone: 'border bg-card text-card-foreground hover:border-primary/40 hover:bg-accent/40',
    subTone: 'text-muted-foreground',
  },
] as const;

export function LandingHero() {
  return (
    <section className="grid gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center">
      <div className="space-y-6">
        <Badge variant="secondary" className="bg-success-soft text-primary">
          Equipment finance underwriting
        </Badge>
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl sm:leading-[1.06]">
          Match every loan request to the lenders that will fund it, and see why.
        </h1>
        <p className="max-w-[54ch] text-base text-muted-foreground text-pretty sm:text-lg">
          Turn lender PDF guidelines into plain-language rules that credit staff review and approve. Then check any
          business loan request against every published lender with clear reasons, quotes, and fit scores.
        </p>
        <div className="grid gap-3 pt-2 sm:grid-cols-2">
          {PORTALS.map(({ to, title, description, tone, subTone }) => (
            <Link key={to} to={to} className={`group flex items-center justify-between gap-3 rounded-xl p-4 transition-colors ${tone}`}>
              <span className="space-y-0.5">
                <span className="block text-sm font-semibold">{title}</span>
                <span className={`block text-xs ${subTone}`}>{description}</span>
              </span>
              <ArrowRight className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </div>
      <ExampleMatchCard />
    </section>
  );
}

function ExampleMatchCard() {
  return (
    <Card aria-label="Example match result" className="gap-4 py-5 shadow-none">
      <CardHeader className="flex flex-row items-center justify-between gap-2 border-b pb-4">
        <span className="text-sm font-semibold">Example match · $120,000 excavator</span>
        <Badge variant="outline" className="font-normal text-muted-foreground">
          No AI in matching
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="space-y-2 rounded-lg border bg-success-soft/45 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">Stearns Bank · Tier 2</span>
            <span className="font-semibold text-primary tabular-nums">86 / 100</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div className="h-full w-[86%] rounded-full bg-primary" />
          </div>
          <p className="text-xs text-foreground/90">Credit score 715 meets the 700 minimum.</p>
          <p className="text-xs text-muted-foreground">“Minimum FICO: 725 Tier 1, 700 Tier 2” · p. 1</p>
        </div>
        <div className="space-y-1.5 border-t pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">Apex Commercial</span>
            <Badge className="bg-flag-soft text-flag">Needs more information</Badge>
          </div>
          <p className="text-xs text-muted-foreground">Standard A if you confirm the PayNet score.</p>
        </div>
        <div className="space-y-1.5 border-t pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">Advantage+ Financing</span>
            <Badge variant="secondary" className="bg-destructive/10 text-destructive">
              Not eligible
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">Loan amount $120,000 is above the $75,000 limit.</p>
        </div>
      </CardContent>
    </Card>
  );
}
