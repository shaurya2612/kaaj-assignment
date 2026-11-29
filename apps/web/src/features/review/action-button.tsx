/** A review action as a button, with the same icon and words on a rule's card and in the bulk bar (D-061). */
import { Check, Undo2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ACTIONS, type ReviewAction } from './review-actions';

const ICON: Record<ReviewAction, typeof Check> = { approve: Check, unapprove: Undo2, reject: X, unreject: Undo2 };

type Props = { action: ReviewAction; variant: 'default' | 'outline' | 'ghost'; disabled: boolean; onClick: () => void; count?: number };

export function ActionButton({ action, variant, disabled, onClick, count }: Props) {
  const Icon = ICON[action];
  return (
    <Button size="sm" variant={variant} disabled={disabled} onClick={onClick}>
      <Icon className="size-4" />
      {ACTIONS[action].label}
      {count !== undefined && ` ${count}`}
    </Button>
  );
}
