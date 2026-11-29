/** For demos: makes a retried step throw on its first attempt, so the dashboard shows a retry (D-049). */
import type { IngestInput, RetriedStep } from './types';

export function failOnce(input: IngestInput, step: RetriedStep, attempt: number): void {
  if (input.failOnce === step && attempt === 0) throw new Error(`${step} failed on purpose on its first attempt (failOnce)`);
}
