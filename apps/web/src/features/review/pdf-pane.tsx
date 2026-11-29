/**
 * The lender's PDF in the browser's own viewer, opened at a page. Any "Page N" link on the screen
 * moves it there: the viewer is reloaded at the new page, because it ignores a changed #page alone.
 */
import { FileText, Upload } from 'lucide-react';
import { createContext, useContext, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { HINTS, SectionLabel } from './labels';

type PdfPage = { page: number; showPage: (page: number) => void };
const PdfPageContext = createContext<PdfPage>({ page: 1, showPage: () => {} });

export function PdfPageProvider({ value, children }: { value: PdfPage; children: ReactNode }) {
  return <PdfPageContext.Provider value={value}>{children}</PdfPageContext.Provider>;
}

export function PdfPane({ documentId, page, uploadHref }: { documentId: string | null; page: number; uploadHref?: string }) {
  if (!documentId) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        <p>This version was entered by hand, so there’s no policy document to show.</p>
        {uploadHref && (
          <Button asChild variant="outline" size="sm">
            <Link to={uploadHref}>
              <Upload className="size-3.5" />
              Upload a PDF for this lender
            </Link>
          </Button>
        )}
      </div>
    );
  }
  return (
    <iframe
      key={page}
      title="Lender policy document"
      src={api.documentFileUrl(documentId, page)}
      className="h-full w-full rounded-lg border bg-card"
    />
  );
}

/** "Page 2": shows that page of the policy beside the requirement. */
export function PageLink({ page, className }: { page: number; className?: string }) {
  const { page: current, showPage } = useContext(PdfPageContext);
  const active = current === page;
  return (
    <button
      type="button"
      onClick={() => showPage(page)}
      aria-label={`Show page ${page} of the policy`}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium transition-colors',
        active ? 'bg-accent text-foreground' : 'text-primary hover:bg-accent',
        className,
      )}
    >
      <FileText className="size-3.5" />
      Page {page}
    </button>
  );
}

/** The lender's own words, with a link to their page. */
export function Quote({ source }: { source: { page: number; quote: string } | null }) {
  if (!source) return <p className="text-sm text-muted-foreground italic">No quote from the policy.</p>;
  return (
    <div className="flex items-start gap-2">
      <blockquote className="min-w-0 flex-1 border-l-2 pl-3 text-sm text-muted-foreground">“{source.quote}”</blockquote>
      <PageLink page={source.page} />
    </div>
  );
}

/** Where a policy rule comes from: its sentence from the policy, or a reviewer's own note (D-057, D-059). */
export function RuleSource({ rule }: { rule: { source: { page: number; quote: string } | null; reviewerSource?: string | null } }) {
  if (rule.reviewerSource) {
    return (
      <div className="space-y-1.5">
        <SectionLabel hint={HINTS.reviewerSource}>Added by a reviewer</SectionLabel>
        <p className="border-l-2 pl-3 text-sm text-muted-foreground">{rule.reviewerSource}</p>
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      <SectionLabel hint={HINTS.sentence}>Sentence from the policy</SectionLabel>
      <Quote source={rule.source} />
    </div>
  );
}
