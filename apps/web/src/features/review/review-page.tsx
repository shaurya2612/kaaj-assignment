/**
 * Reviewing a draft policy: the lender's PDF on the left, at the page being discussed; on the right,
 * the review tabs, or, at `/publish`, "Review and publish": what needs a look, the policy with its
 * changes, and Publish (D-096). Published and archived versions open read-only, with the way into a
 * new draft (D-060).
 */
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Send, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { friendlyError } from '@/lib/friendly-error';
import { lenderPaths } from '@/lib/paths';
import { LenderActions } from './lender-actions';
import { PdfPageProvider, PdfPane } from './pdf-pane';
import { PublishReview } from './publish/publish-review';
import { ReviewTabs } from './review-tabs';
import { useCatalog } from './use-review';

const STATUS_WORD = { draft: 'Draft', published: 'Published', archived: 'Replaced by a newer version' } as const;

export function ReviewPage({ publishing = false }: { publishing?: boolean }) {
  const { id = '' } = useParams();
  const version = useQuery({ queryKey: ['version', id], queryFn: () => api.version(id) });
  const { catalog, isError } = useCatalog(id);
  const [page, setPage] = useState(1);
  const pdf = useMemo(() => ({ page, showPage: setPage }), [page]);

  if (version.isError || isError) return <p className="text-sm text-destructive">{friendlyError(version.error)}</p>;
  if (!version.data || !catalog) return <Skeleton className="h-10 w-80" />;
  const v = version.data;
  const readOnly = v.status !== 'draft';
  // Only a draft can be published; a published or replaced version opens its review page.
  if (publishing && readOnly) return <Navigate to={lenderPaths.review(v.id)} replace />;
  const openClauses = v.unmapped.filter((c) => c.category === 'unmapped' && !c.resolution).length;
  const back = publishing
    ? { to: lenderPaths.review(v.id), label: `Back to reviewing draft ${v.versionNo}` }
    : { to: lenderPaths.detail(v.lenderId), label: `All versions of ${v.lender.name}` };

  return (
    <PdfPageProvider value={pdf}>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="h-[60dvh] lg:sticky lg:top-20 lg:h-[calc(100dvh-7rem)]">
          <PdfPane documentId={v.sourceDocumentId} page={page} uploadHref={!readOnly ? lenderPaths.uploadFor(v.lenderId) : undefined} />
        </div>
        <div className="min-w-0 space-y-6">
          <Link to={back.to} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" />
            {back.label}
          </Link>
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-balance">{publishing ? `Review and publish ${v.lender.name}` : v.lender.name}</h1>
              <p className="mt-1 flex items-center gap-2 text-muted-foreground">
                Version {v.versionNo}
                <Badge variant="secondary">{STATUS_WORD[v.status]}</Badge>
              </p>
            </div>
            {readOnly ? (
              <LenderActions lenderId={v.lenderId} />
            ) : (
              !publishing && (
                <div className="flex flex-col items-end gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild variant="outline">
                      <Link to={lenderPaths.uploadFor(v.lenderId)}>
                        <Upload className="size-4" />
                        Upload PDF
                      </Link>
                    </Button>
                    <Button asChild>
                      <Link to={lenderPaths.publish(v.id)}>
                        <Send className="size-4" />
                        Review and publish
                      </Link>
                    </Button>
                  </div>
                  {openClauses > 0 && <p className="text-xs text-muted-foreground">Decide on {openClauses} {openClauses === 1 ? 'sentence' : 'sentences'} first</p>}
                </div>
              )
            )}
          </header>
          {publishing ? <PublishReview version={v} catalog={catalog} openClauses={openClauses} /> : <ReviewTabs version={v} catalog={catalog} openClauses={openClauses} />}
        </div>
      </div>
    </PdfPageProvider>
  );
}
