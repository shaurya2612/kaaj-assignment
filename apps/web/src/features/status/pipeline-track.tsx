/**
 * The status page's centrepiece: the four stages as one rail. Finished stages are filled, the current
 * one has a slow sweep (still under reduced motion), and a stopped run marks the stage it stopped on.
 */
import { Check, X } from 'lucide-react';
import type { Run } from '@/lib/api';
import { STAGES, stageIndex } from '@/lib/run-stage';
import { cn } from '@/lib/utils';

type State = 'done' | 'active' | 'stopped' | 'waiting';

function stateOf(i: number, current: number, run: Pick<Run, 'status'>): State {
  if (run.status === 'pending_review') return 'done';
  if (i < current) return 'done';
  if (i === current) return run.status === 'failed' ? 'stopped' : 'active';
  return 'waiting';
}

export function PipelineTrack({ run }: { run: Pick<Run, 'status' | 'startedAt' | 'error'> }) {
  const current = stageIndex(run);
  return (
    <ol className="grid gap-5 sm:grid-cols-4 sm:gap-3" aria-label="Progress">
      {STAGES.map((stage, i) => {
        const state = stateOf(i, current, run);
        return (
          <li key={stage.status} aria-current={state === 'active' ? 'step' : undefined} className="flex gap-3 sm:block">
            <div
              className={cn(
                'relative h-1.5 w-1.5 shrink-0 self-stretch overflow-hidden rounded-full bg-muted sm:h-1.5 sm:w-full',
                state === 'done' && 'bg-primary',
                state === 'stopped' && 'bg-destructive',
              )}
            >
              {state === 'active' && <span className="stage-sweep absolute inset-y-0 left-0 w-2/5 rounded-full bg-primary" />}
            </div>
            <div className="sm:mt-3">
              <p className={cn('flex items-center gap-1.5 text-sm font-medium', state === 'waiting' && 'text-muted-foreground')}>
                {state === 'done' && <Check className="size-3.5 text-primary" aria-hidden />}
                {state === 'stopped' && <X className="size-3.5 text-destructive" aria-hidden />}
                {stage.label}
                <span className="sr-only">{` (${state === 'done' ? 'done' : state === 'active' ? 'in progress' : state === 'stopped' ? 'stopped here' : 'not started'})`}</span>
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">{state === 'stopped' ? 'Stopped here' : state === 'done' ? stage.done : stage.detail}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
