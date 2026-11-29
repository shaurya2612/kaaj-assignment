/** A lender's versions, newest first; each opens on the review page (read-only unless it's a draft). */
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { VersionSummary } from '@/lib/api-types';
import { lenderPaths } from '@/lib/paths';
import { cn } from '@/lib/utils';
import { type DraftState, versionStatusWord } from './draft-state';

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function tone(v: VersionSummary, state: DraftState) {
  if (v.status === 'published') return 'bg-success-soft text-primary';
  if (v.id === state.openDraft?.id) return 'bg-flag-soft text-flag';
  return 'bg-muted text-muted-foreground';
}

export function VersionHistory({ versions, state }: { versions: VersionSummary[]; state: DraftState }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Version</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Where it came from</TableHead>
          <TableHead>Date</TableHead>
          <TableHead className="sr-only">Open</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {versions.map((v) => (
          <TableRow key={v.id}>
            <TableCell className="font-medium">Version {v.versionNo}</TableCell>
            <TableCell>
              <Badge variant="secondary" className={cn(tone(v, state))}>
                {versionStatusWord(v, state)}
              </Badge>
            </TableCell>
            <TableCell className="text-muted-foreground">{v.changeNote ?? '—'}</TableCell>
            <TableCell className="text-muted-foreground">{v.publishedAt ? `Published ${day(v.publishedAt)}` : `Started ${day(v.createdAt)}`}</TableCell>
            <TableCell className="text-right">
              <Link to={lenderPaths.review(v.id)} className="text-sm font-medium text-primary underline-offset-4 hover:underline" aria-label={`Open version ${v.versionNo}`}>
                {v.status === 'draft' ? 'Review' : 'View'}
              </Link>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
