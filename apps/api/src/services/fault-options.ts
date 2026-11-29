/** The submit route's demo switches for forcing a lender check to fail (D-083, D-086). */
import { ValidationError } from '../errors';

export type FaultOptions = { failOnceLender?: string | undefined; alwaysFailLender?: string | undefined } | null | undefined;

/**
 * Returns the switches to pass to the workflow. They are accepted only when the server runs with
 * ENABLE_FAULT_INJECTION=1, so nobody can make real checks fail on a shared server.
 */
export function faultOptions(body: FaultOptions, enabled: boolean) {
  const failOnceLender = body?.failOnceLender ?? null;
  const alwaysFailLender = body?.alwaysFailLender ?? null;
  if (!enabled && (failOnceLender || alwaysFailLender)) {
    const message = 'Forcing a lender check to fail is a demo setting. Start the server with ENABLE_FAULT_INJECTION=1 to use it.';
    throw new ValidationError(
      [failOnceLender && 'body.failOnceLender', alwaysFailLender && 'body.alwaysFailLender']
        .filter((p): p is string => !!p)
        .map((path) => ({ path, message })),
    );
  }
  return { failOnceLender, alwaysFailLender };
}
