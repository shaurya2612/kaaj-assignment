/** The two portals side by side, right after the logo, with the current one filled in (D-095). */
import { Link } from 'react-router';
import { businessPaths, lenderPaths } from '@/lib/paths';
import { cn } from '@/lib/utils';

export type Portal = 'lenders' | 'businesses';

export const PORTALS: { portal: Portal; label: string; to: string }[] = [
  { portal: 'lenders', label: 'Lender portal', to: lenderPaths.list },
  { portal: 'businesses', label: 'Business portal', to: businessPaths.list },
];

/** The two portals side by side, the current one filled in, right after the logo. */
export function PortalSwitch({ current }: { current: Portal }) {
  return (
    <nav aria-label="Portals" className="flex items-center rounded-lg bg-muted p-0.5">
      {PORTALS.map((p) => (
        <Link
          key={p.portal}
          to={p.to}
          aria-current={p.portal === current ? 'page' : undefined}
          className={cn(
            'rounded-md px-3 py-1 text-sm whitespace-nowrap transition-colors',
            p.portal === current ? 'bg-background font-medium text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {p.label}
        </Link>
      ))}
    </nav>
  );
}
