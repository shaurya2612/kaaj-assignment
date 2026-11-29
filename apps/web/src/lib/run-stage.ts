/**
 * How an extraction run reads to a reviewer: the pipeline's stages in plain words, which one the run
 * is on, and how long it has taken. Pure, so the status page and the uploads list agree.
 */
import type { Run, RunStatus } from './api';

export const STAGES = [
  { status: 'queued', label: 'Waiting to start', detail: 'In the queue', done: 'Started' },
  { status: 'extracting', label: 'Reading the policy', detail: 'Finding the programs and requirements', done: 'Requirements found' },
  { status: 'validating', label: 'Double-checking', detail: 'Comparing each requirement with the document', done: 'Checked against the document' },
  { status: 'pending_review', label: 'Ready for review', detail: 'Check it, then publish it', done: 'Waiting for you to check it' },
] as const;

export const isFinished = (status: RunStatus) => status === 'pending_review' || status === 'failed';

/** Which stage each workflow step belongs to, to place a failure (D-049). */
const STEP_STAGE: Record<string, number> = { 'extract-text': 1, 'llm-extract': 1, 'validate-draft': 2, 'read-back': 2, 'save-draft-version': 2 };

/** The index of the stage the run is on; a failed run stays on the stage whose step failed. */
export function stageIndex(run: Pick<Run, 'status' | 'startedAt' | 'error'>): number {
  if (run.status !== 'failed') return STAGES.findIndex((s) => s.status === run.status);
  const step = run.error?.match(/^([a-z-]+):/)?.[1];
  return step && step in STEP_STAGE ? STEP_STAGE[step]! : run.startedAt ? 1 : 0;
}

export const STATUS_LABEL: Record<RunStatus, string> = {
  queued: 'Waiting',
  extracting: 'Reading',
  validating: 'Checking',
  pending_review: 'Ready for review',
  failed: 'Didn’t finish',
};

/** Seconds from when the run was created to when it finished, or to `now` while it runs. */
export function elapsedSeconds(run: Pick<Run, 'createdAt' | 'finishedAt'>, now: number): number {
  const end = run.finishedAt ? Date.parse(run.finishedAt) : now;
  return Math.max(0, Math.round((end - Date.parse(run.createdAt)) / 1000));
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  return `${m} min ${String(seconds % 60).padStart(2, '0')} s`;
}

/** "just now", "4 min ago", "3 h ago", or the date for anything older than a day. */
export function timeAgo(iso: string, now: number): string {
  const s = Math.round((now - Date.parse(iso)) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
