/** Tells the reviewer how many answers stop the form from saving, and where to look. */
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export function FormProblemsAlert({ count }: { count: number }) {
  if (!count) return null;
  return (
    <Alert variant="destructive" role="alert">
      <AlertTitle>{count === 1 ? '1 answer needs attention' : `${count} answers need attention`}</AlertTitle>
      <AlertDescription>Each one is marked below with what to fix. Nothing has been saved yet.</AlertDescription>
    </Alert>
  );
}
