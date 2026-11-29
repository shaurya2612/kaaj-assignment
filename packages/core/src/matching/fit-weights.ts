/** Fit-score weights and headroom-eligible operators (D-009, D-079). */

export const FIT_WEIGHTS = {
  headroom: 50,
  programPosition: 30,
  softRules: 20,
} as const;

export const HEADROOM_OPERATORS = new Set(['min', 'max', 'between', 'lookup'] as const);
