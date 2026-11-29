/** Shared portal header, layout shell, and portal wrappers for lenders and businesses (D-073). */
import { ArrowLeftRight } from 'lucide-react';
import { Link, NavLink, Outlet, useMatch } from 'react-router';
import { businessPaths, HOME_PATH, lenderPaths } from '@/lib/paths';
import { cn } from '@/lib/utils';
import { BackToTop } from './back-to-top';
import { ThemeToggle } from './theme-toggle';

export type PortalNavItem = { label: string; to: string; end?: boolean };
export type PortalSwitch = { label: string; to: string };

type AppShellProps = {
  portalName: string;
  nav: readonly PortalNavItem[];
  switchTo: PortalSwitch;
  wide?: boolean;
};

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-md px-3 py-1.5 text-sm transition-colors',
    isActive ? 'bg-accent font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
  );

/** A quiet top bar and a centred page; the review page, with the PDF beside it, is wider. */
export function AppShell({ portalName, nav, switchTo, wide = false }: AppShellProps) {
  const width = wide ? 'max-w-[96rem]' : 'max-w-6xl';
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        <div className={cn('mx-auto flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2 sm:flex-nowrap sm:py-0', width)}>
          <div className="flex items-center gap-3">
            <Link to={HOME_PATH} className="flex shrink-0 items-center gap-2.5 whitespace-nowrap font-semibold tracking-tight">
              <BrandMark />
              Lender Match
            </Link>
            <span aria-hidden className="h-4 w-px bg-border" />
            <span className="text-xs font-medium text-muted-foreground">{portalName}</span>
          </div>
          <nav aria-label={portalName} className="flex items-center gap-1">
            {nav.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Link
              to={switchTo.to}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ArrowLeftRight className="size-3.5 shrink-0" />
              <span>{switchTo.label}</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className={cn('mx-auto px-5', width, wide ? 'py-6' : 'py-10 sm:py-14')}>
        <Outlet />
      </main>
      <BackToTop />
    </div>
  );
}

export function LenderShell() {
  const wide = useMatch(lenderPaths.reviewPattern) !== null;
  return (
    <AppShell
      portalName="Lender portal"
      wide={wide}
      nav={[
        { label: 'Lenders', to: lenderPaths.list, end: true },
        { label: 'Upload a policy', to: lenderPaths.upload },
      ]}
      switchTo={{ label: 'Switch to the business portal', to: businessPaths.list }}
    />
  );
}

export function BusinessShell() {
  return (
    <AppShell
      portalName="Business portal"
      nav={[
        { label: 'Businesses', to: businessPaths.list, end: true },
        { label: 'Add a business', to: businessPaths.create },
      ]}
      switchTo={{ label: 'Switch to the lender portal', to: lenderPaths.list }}
    />
  );
}

/** A folded page with a rule across it: a policy turned into rules. */
export function BrandMark() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className="size-5 shrink-0 text-primary">
      <path d="M4 2.5h8l4 4v11H4z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 2.5v4h4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7 11h6M7 14h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
