import { describe, expect, it } from 'vitest';
import { elapsedSeconds, formatDuration, isFinished, stageIndex, timeAgo } from '../run-stage';

describe('stageIndex', () => {
  it('follows the run status through the four stages', () => {
    expect(stageIndex({ status: 'queued', startedAt: null, error: null })).toBe(0);
    expect(stageIndex({ status: 'extracting', startedAt: 'x', error: null })).toBe(1);
    expect(stageIndex({ status: 'validating', startedAt: 'x', error: null })).toBe(2);
    expect(stageIndex({ status: 'pending_review', startedAt: 'x', error: null })).toBe(3);
  });

  it('places a failure on the stage whose step failed', () => {
    expect(stageIndex({ status: 'failed', startedAt: 'x', error: 'llm-extract: timed out' })).toBe(1);
    expect(stageIndex({ status: 'failed', startedAt: 'x', error: 'read-back: boom' })).toBe(2);
    expect(stageIndex({ status: 'failed', startedAt: null, error: 'could not start the workflow' })).toBe(0);
  });
});

describe('isFinished', () => {
  it('is true only for ready and failed runs', () => {
    expect(['queued', 'extracting', 'validating', 'pending_review', 'failed'].map((s) => isFinished(s as never))).toEqual([false, false, false, true, true]);
  });
});

describe('elapsedSeconds', () => {
  it('counts to the finish, or to now while running', () => {
    expect(elapsedSeconds({ createdAt: '2026-01-01T00:00:00Z', finishedAt: '2026-01-01T00:01:05Z' }, 0)).toBe(65);
    expect(elapsedSeconds({ createdAt: '2026-01-01T00:00:00Z', finishedAt: null }, Date.parse('2026-01-01T00:00:12Z'))).toBe(12);
  });
});

describe('formatDuration', () => {
  it('reads as seconds, then minutes and seconds', () => {
    expect(formatDuration(42)).toBe('42 s');
    expect(formatDuration(83)).toBe('1 min 23 s');
  });
});

describe('timeAgo', () => {
  it('says how long ago in plain words', () => {
    const now = Date.parse('2026-01-02T12:00:00Z');
    expect(timeAgo('2026-01-02T11:59:50Z', now)).toBe('just now');
    expect(timeAgo('2026-01-02T11:40:00Z', now)).toBe('20 min ago');
    expect(timeAgo('2026-01-02T09:00:00Z', now)).toBe('3 h ago');
    expect(timeAgo('2025-12-20T09:00:00Z', now)).toMatch(/Dec|20/);
  });
});
