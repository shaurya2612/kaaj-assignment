import { Link, NavLink, Outlet, useMatch } from 'react-router';
import { cn } from '@/lib/utils';
import { BackToTop } from './back-to-top';
import { ThemeToggle } from './theme-toggle';

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn('rounded-md px-3 py-1.5 text-sm transition-colors', isActive ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground');

/** A quiet top bar and a centred page; the pages carry the content. The review page, with the PDF beside it, is wider. */
export function AppShell() {
  const wide = useMatch('/versions/:id') !== null;
  const width = wide ? 'max-w-[96rem]' : 'max-w-6xl';
  return (
    <div className="min-h-dvh">
      <header className="border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/70 sticky top-0 z-20">
        <div className={cn('mx-auto flex h-14 items-center gap-6 px-5', width)}>
          <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <Mark />
            Lender Match
          </Link>
          <nav className="flex items-center gap-1">
            <NavLink to="/" end className={navClass}>
              Upload
            </NavLink>
            <NavLink to="/lenders" className={navClass}>
              Lenders
            </NavLink>
          </nav>
          <div className="ml-auto">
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

/** A folded page with a rule across it: a policy turned into rules. */
function Mark() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className="size-5 text-primary">
      <path d="M4 2.5h8l4 4v11H4z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 2.5v4h4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7 11h6M7 14h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
