/** Shared portal header (logo, portal switch, the portal's pages), layout shell, and portal wrappers (D-073, D-095). */
import { Link, NavLink, Outlet, useMatch } from 'react-router';
import { businessPaths, HOME_PATH, lenderPaths } from '@/lib/paths';
import { cn } from '@/lib/utils';
import { BackToTop } from './back-to-top';
import { BrandMark } from './brand-mark';
import { PORTALS, PortalSwitch, type Portal } from './portal-switch';
import { ThemeToggle } from './theme-toggle';

export type PortalNavItem = { label: string; to: string; end?: boolean };

type AppShellProps = {
  portal: Portal;
  nav: readonly PortalNavItem[];
  wide?: boolean;
};

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-md px-3 py-1.5 text-sm transition-colors',
    isActive ? 'bg-accent font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
  );

/** A quiet top bar and a centred page; the review page, with the PDF beside it, is wider. */
export function AppShell({ portal, nav, wide = false }: AppShellProps) {
  const portalName = PORTALS.find((p) => p.portal === portal)!.label;
  const width = wide ? 'max-w-[96rem]' : 'max-w-6xl';
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        <div className={cn('mx-auto flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2 sm:flex-nowrap sm:py-0', width)}>
          <div className="flex items-center gap-4">
            <Link to={HOME_PATH} className="flex shrink-0 items-center gap-2 whitespace-nowrap font-semibold tracking-tight">
              <BrandMark />
              Lender Match
            </Link>
            <PortalSwitch current={portal} />
          </div>
          <span aria-hidden className="hidden h-5 w-px bg-border sm:block" />
          <nav aria-label={portalName} className="flex items-center gap-1">
            {nav.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center">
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
  const reviewing = useMatch(lenderPaths.reviewPattern);
  const publishing = useMatch(lenderPaths.publishPattern);
  const wide = reviewing !== null || publishing !== null;
  return (
    <AppShell
      portal="lenders"
      wide={wide}
      nav={[
        { label: 'Lenders', to: lenderPaths.list, end: true },
        { label: 'Upload a policy', to: lenderPaths.upload },
      ]}
    />
  );
}

export function BusinessShell() {
  return (
    <AppShell
      portal="businesses"
      nav={[
        { label: 'Businesses', to: businessPaths.list, end: true },
        { label: 'Add a business', to: businessPaths.create },
      ]}
    />
  );
}
