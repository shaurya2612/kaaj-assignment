/** Maps a rule's `whenMissing` policy onto an operator outcome (D-016, D-029). */
import type { WhenMissing } from '../../enums';
import type { OperatorOutcome } from './types';

export function missingOutcome(
  whenMissing: WhenMissing,
  missingFields: string[],
  detail?: string,
): OperatorOutcome {
  if (whenMissing === 'pass') return { outcome: 'pass', headroom: null, detail };
  if (whenMissing === 'fail') return { outcome: 'fail', headroom: null, detail };
  return { outcome: 'unknown', headroom: null, missingFields, detail };
}
