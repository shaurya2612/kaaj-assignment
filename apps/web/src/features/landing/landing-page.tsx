/** Public landing page with a slim header, workflow summary, feature grid, and both portal links (D-073). */
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { BrandMark } from '@/components/brand-mark';
import { BackToTop } from '@/components/back-to-top';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { businessPaths, HOME_PATH, lenderPaths } from '@/lib/paths';
import { FeatureGrid } from './feature-grid';
import { HowItWorks } from './how-it-works';
import { LandingHero } from './landing-hero';

export function LandingPage() {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-2 sm:flex-nowrap sm:py-0">
          <Link to={HOME_PATH} className="flex shrink-0 items-center gap-2.5 whitespace-nowrap font-semibold tracking-tight">
            <BrandMark />
            Lender Match
          </Link>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Link to={lenderPaths.list} className="rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
              Lenders
            </Link>
            <Link to={businessPaths.list} className="rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
              Businesses
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-16 px-5 py-12 sm:space-y-20 sm:py-16">
        <LandingHero />
        <HowItWorks />
        <FeatureGrid />
        <section aria-labelledby="portal-cta-heading" className="flex flex-col gap-4 rounded-xl border bg-card p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="space-y-1">
            <h2 id="portal-cta-heading" className="text-lg font-semibold tracking-tight">
              Choose a portal to begin
            </h2>
            <p className="text-sm text-muted-foreground">
              Review lender policies before publishing, or manage business profiles and loan requests.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link to={businessPaths.list}>
                Open business portal
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to={lenderPaths.list}>
                Open lender portal
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </section>
      </main>
      <BackToTop />
    </div>
  );
}
