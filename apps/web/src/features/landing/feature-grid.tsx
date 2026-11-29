/** Eight core capabilities highlighted on the landing page. */
import { CheckCircle2, FileText, Gauge, History, Layers, ListChecks, RefreshCw, Scale } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

const FEATURES = [
  {
    icon: FileText,
    title: 'Every sentence quoted',
    body: 'Policies are read directly from lender PDFs, linking every rule to its exact page and wording.',
  },
  {
    icon: CheckCircle2,
    title: 'Plain rules a person approves',
    body: 'Credit staff review, edit, and approve rules in plain language before anything affects matching.',
  },
  {
    icon: History,
    title: 'Versioned policies',
    body: 'Published versions stay immutable for auditability, and updates start as drafts with a clear change summary.',
  },
  {
    icon: Scale,
    title: 'Decisions explained, never guessed',
    body: 'Matching never uses AI. Every pass, fail, or missing-data result is deterministic and backed by its rule.',
  },
  {
    icon: Gauge,
    title: 'Transparent fit score',
    body: 'A 0–100 score ranks eligible lenders by headroom above limits, program tier reached, and preferred criteria.',
  },
  {
    icon: ListChecks,
    title: 'A few questions, not a long form',
    body: 'Businesses answer only core questions up front; follow-up questions are ranked by how many lenders they can decide.',
  },
  {
    icon: Layers,
    title: 'Lenders checked in parallel',
    body: 'Published lenders run side by side with automatic retries so one hiccup never blocks the rest.',
  },
  {
    icon: RefreshCw,
    title: 'Re-checked on policy updates',
    body: 'Publishing a revised policy automatically re-checks affected open loan requests while preserving history.',
  },
] as const;

export function FeatureGrid() {
  return (
    <section aria-labelledby="features-heading" className="space-y-8 border-t pt-14 sm:pt-16">
      <div className="space-y-2">
        <p className="text-xs font-semibold tracking-wider text-primary uppercase">What’s built in</p>
        <h2 id="features-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Built for credit teams and deal operators
        </h2>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <Card key={title} className="gap-3 py-5 shadow-none">
            <CardContent className="space-y-2.5">
              <div className="inline-flex size-8 items-center justify-center rounded-md bg-accent text-primary">
                <Icon className="size-4" />
              </div>
              <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">{body}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
