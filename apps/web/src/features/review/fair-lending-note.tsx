/** Why a sentence the reading flagged for fair lending should only be marked as not needed (D-053). */
import { Scale } from 'lucide-react';

export function FairLendingNote({ concern }: { concern: string }) {
  return (
    <div className="flex gap-2 rounded-md bg-flag-soft px-3 py-2 text-sm">
      <Scale className="mt-0.5 size-4 shrink-0 text-flag" aria-hidden />
      <p>
        <span className="font-medium text-flag">Possible fair-lending concern. </span>
        {concern} A policy rule or an underwriter check would still screen applicants on it, so mark it as not needed unless compliance
        says otherwise.
      </p>
    </div>
  );
}
