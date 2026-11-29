import { describe, expect, it } from 'vitest';
import { LENDERS, lender, version } from '../../../../test/lenders';
import { draftState, versionStatusWord } from '../draft-state';

const harbor = LENDERS[1]!;

describe('draftState', () => {
  it('finds the published version and the draft newer than it', () => {
    expect(draftState(harbor)).toMatchObject({ published: { id: 'h2' }, openDraft: { id: 'h3' } });
  });

  it('treats a draft older than the published version as left over, not in progress (D-060)', () => {
    const l = lender({ id: 'l', name: 'Cedar', versions: [version({ id: 'b', versionNo: 2, status: 'published' }), version({ id: 'a', versionNo: 1, status: 'draft' })] });
    expect(draftState(l)).toEqual({ published: expect.objectContaining({ id: 'b' }), openDraft: null });
  });

  it('takes the newest draft when nothing is published', () => {
    const l = lender({ id: 'l', name: 'New', versions: [version({ id: 'a', versionNo: 1, status: 'draft' }), version({ id: 'b', versionNo: 2, status: 'draft' })] });
    expect(draftState(l)).toEqual({ published: null, openDraft: expect.objectContaining({ id: 'b' }) });
  });
});

describe('versionStatusWord', () => {
  it('says each version’s place in plain words', () => {
    const state = draftState(harbor);
    expect(harbor.versions.map((v) => versionStatusWord(v, state))).toEqual(['Draft in review', 'Used for matching', 'Replaced']);
    expect(versionStatusWord(version({ id: 'z', versionNo: 1, status: 'draft' }), state)).toBe('Old draft, never published');
  });
});
