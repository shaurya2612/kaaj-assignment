/** Hatchet reports a task's error as a JSON string `{ message, stack }`; this keeps just the message. */
export function errorMessage(reason: unknown): string {
  const raw = reason instanceof Error ? reason.message : String(reason);
  try {
    const parsed = JSON.parse(raw) as { message?: unknown };
    return typeof parsed.message === 'string' ? parsed.message : raw;
  } catch {
    return raw;
  }
}
