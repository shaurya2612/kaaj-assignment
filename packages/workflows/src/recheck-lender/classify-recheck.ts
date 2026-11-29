/** Pure impact classifier: decides which open submitted apps need re-checking after a policy publish (D-048). */
import {
  askedSourcesFor,
  diffPolicies,
  fieldsRead,
  type FieldDefinition,
  type Policy,
  type Rule,
} from '@lender-match/core';
import type { RecheckDecision } from './types';

const INFO_SEVERITIES = new Set<Rule['severity']>(['doc_requirement', 'pricing', 'manual_check']);
const isInfoRule = (r: Rule) => INFO_SEVERITIES.has(r.severity);

export type OpenAppCandidate = {
  applicationId: string;
  answers: Readonly<Record<string, unknown>>;
  hasPreviousResult: boolean;
};

export function classifyRecheckApps(input: {
  previousPolicy: Policy | null;
  newPolicy: Policy;
  catalog: readonly FieldDefinition[];
  apps: readonly OpenAppCandidate[];
}): Map<string, RecheckDecision> {
  const out = new Map<string, RecheckDecision>();
  if (!input.previousPolicy) {
    for (const app of input.apps) out.set(app.applicationId, 'recheck');
    return out;
  }

  const diff = diffPolicies(input.previousPolicy, input.newPolicy);
  const programChanged =
    diff.programs.added.length > 0 ||
    diff.programs.removed.length > 0 ||
    diff.programs.changed.some((c) => c.changed.some((f) => f === 'rank' || f === 'appliesWhen' || f === 'rateNote'));

  const nonInfoAddedOrRemoved =
    diff.rules.added.some((r) => !isInfoRule(r)) || diff.rules.removed.some((r) => !isInfoRule(r));
  const nonInfoChanged = diff.rules.changed.filter((c) => !isInfoRule(c.before) || !isInfoRule(c.after));
  const structuralRuleChange = nonInfoChanged.some((c) => c.changed.includes('whenMissing') || c.changed.includes('severity'));

  if (programChanged || nonInfoAddedOrRemoved || structuralRuleChange) {
    for (const app of input.apps) out.set(app.applicationId, 'recheck');
    return out;
  }

  const infoChanged =
    diff.rules.added.some(isInfoRule) ||
    diff.rules.removed.some(isInfoRule) ||
    diff.rules.changed.some((c) => isInfoRule(c.before) || isInfoRule(c.after));

  const catalogMap = new Map(input.catalog.map((f) => [f.key, f]));
  const changedFields = new Set<string>();
  for (const change of nonInfoChanged) {
    for (const field of [...fieldsRead(change.before), ...fieldsRead(change.after)]) {
      for (const source of askedSourcesFor(field, catalogMap)) changedFields.add(source);
    }
  }

  for (const app of input.apps) {
    if (!app.hasPreviousResult) {
      out.set(app.applicationId, 'recheck');
      continue;
    }
    const touchesChangedField =
      changedFields.size > 0 &&
      [...changedFields].some((key) => app.answers[key] !== undefined && app.answers[key] !== null && app.answers[key] !== '');
    if (touchesChangedField) out.set(app.applicationId, 'recheck');
    else out.set(app.applicationId, infoChanged ? 'carry_over_info' : 'carry_over');
  }
  return out;
}
