/** Errors the version repos throw; the API turns each into its HTTP status and error code. */

export class NotFoundError extends Error {
  override name = 'NotFoundError';
  constructor(readonly entity: string, id: string) {
    super(`${entity} ${id} not found`);
  }
}

/** The request conflicts with the current state, e.g. editing a published version (D-010). */
export class ConflictError extends Error {
  override name = 'ConflictError';
  constructor(
    readonly code:
      | 'not_draft'
      | 'publish_blocked'
      | 'program_in_use'
      | 'already_resolved'
      | 'not_resolved'
      | 'duplicate'
      | 'withdrawn'
      | 'run_in_progress',
    message: string,
  ) {
    super(message);
  }
}

/** The data is well-formed but not acceptable, e.g. a rule on a program that doesn't exist. */
export class InvalidError extends Error {
  override name = 'InvalidError';
}
