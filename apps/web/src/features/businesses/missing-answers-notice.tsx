/** When a check stopped on missing answers: say so plainly and link to the page where each can be added (D-089). */
import { CircleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { Field } from '@/lib/api-types';
import type { ApplicationDetail } from '@/lib/business-api-types';
import { businessPaths } from '@/lib/paths';

type MissingAnswersNoticeProps = { app: Pick<ApplicationDetail, 'id' | 'businessId'>; missing: readonly Field[] };

export function MissingAnswersNotice({ app, missing }: MissingAnswersNoticeProps) {
  const profile = missing.filter((f) => f.scope === 'profile').map((f) => f.key);
  const deal = missing.filter((f) => f.scope === 'deal').map((f) => f.key);
  const here = businessPaths.application(app.businessId, app.id);
  const n = missing.length;
  // When only business details are missing, saving them checks lenders straight away.
  const businessLink = businessPaths.edit(app.businessId, { missing: profile, from: here, check: deal.length ? undefined : app.id });

  return (
    <Alert variant="destructive">
      <CircleAlert className="size-4" />
      <AlertTitle>Lenders weren’t checked: {n === 1 ? '1 answer is missing' : `${n} answers are missing`}</AlertTitle>
      <AlertDescription className="space-y-3">
        <p>Each button opens the page where {n === 1 ? 'it goes' : 'they go'}, with the missing {n === 1 ? 'question' : 'questions'} marked. Once saved, lenders are checked again.</p>
        <div className="flex flex-wrap gap-2">
          {profile.length > 0 && (
            <Button asChild size="sm">
              <Link to={businessLink}>Add business details ({profile.length})</Link>
            </Button>
          )}
          {deal.length > 0 && (
            <Button asChild size="sm" variant={profile.length ? 'outline' : 'default'}>
              <Link to={businessPaths.editApplication(app.businessId, app.id, { missing: deal })}>Add loan details ({deal.length})</Link>
            </Button>
          )}
        </div>
      </AlertDescription>
    </Alert>
  );
}
