import { createDocumentRepo } from '@lender-match/db';
import { describe, expect, it } from 'vitest';
import { fakeFieldReviewer, saveDraft, useApi } from '../../../test/helpers';
import type { ApiDeps } from '../../deps';
import { checkedRule, parseRule, versionView } from '../checked-rule';

describe('parseRule', () => {
  it('validates against the core rule schema, with paths under the prefix', () => {
    expect(parseRule({ program: null, operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard' }).operator).toBe('min');
    expect(() => parseRule({ operator: 'min' }, 'body.rule')).toThrow('the request is not valid');
  });
});

describe('checkedRule', () => {
  const api = useApi();
  const deps = (): ApiDeps => ({
    db: api.db,
    documents: { repo: createDocumentRepo(api.db), storage: api.storage },
    trigger: async () => '',
    triggerUnderwrite: async () => '',
    triggerRecheck: async () => '',
    fieldReviewer: fakeFieldReviewer().reviewer,
  });

  it("re-checks an edited rule against the version's page text (D-050)", async () => {
    const view = await versionView(deps(), await saveDraft(api.db));
    const [gold] = view.rules;
    const edited = await checkedRule(deps(), view, parseRule({ ...gold, id: undefined, value: 650 }), gold!.id);
    expect(edited.flags.map((f) => f.code)).toEqual(['number_not_in_quote']);
    expect((await checkedRule(deps(), view, parseRule({ ...gold, id: undefined }), gold!.id)).flags).toEqual([]);
  });

  it('refuses a field that is not in the catalog', async () => {
    const view = await versionView(deps(), await saveDraft(api.db));
    const rule = parseRule({ ...view.rules[0], id: undefined, field: 'guarantor.nope' });
    await expect(checkedRule(deps(), view, rule, null)).rejects.toMatchObject({ fields: [{ path: 'body.field' }] });
  });
});
