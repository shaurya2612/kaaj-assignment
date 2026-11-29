import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { stubApi } from '../../../../test/render';
import { clause } from '../../../../test/version';
import type { NewRuleForm } from '../new-rule';
import { useAddRule } from '../use-add-rule';

const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
const form = (f: Partial<NewRuleForm> = {}): NewRuleForm => ({
  fieldKey: null,
  newField: { label: 'Owns home', question: 'Own a home?', inputType: 'boolean', group: 'guarantor' },
  check: 'is_true',
  number: Number.NaN,
  codes: [],
  severity: 'hard',
  program: null,
  reviewerSource: '',
  ...f,
});

describe('useAddRule', () => {
  it('for a sentence: checks the new question on the sentence, then resolves it with the rule', async () => {
    const onDone = vi.fn();
    const calls = stubApi({ 'POST /unmapped/c1/new-field': { field: { key: 'guarantor.owns_home' }, review: { verdict: 'ok' } }, 'POST /unmapped/c1/resolve': {} });
    const { result } = renderHook(() => useAddRule({ versionId: 'v1', documentId: 'd1', clause: clause({}), onDone }), { wrapper });
    act(() => result.current.submit(form()));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(calls.map((c) => c.url)).toEqual(['/api/unmapped/c1/new-field', '/api/unmapped/c1/resolve']);
  });

  it('keeps a refusal for the dialog instead of adding the rule', async () => {
    const review = { verdict: 'irrelevant', reason: 'No.', duplicateOf: null, suggestion: null };
    const calls = stubApi({ 'POST /versions/v1/new-field': { field: null, review } });
    const { result } = renderHook(() => useAddRule({ versionId: 'v1', documentId: 'd1', clause: null, onDone: () => {} }), { wrapper });
    act(() => result.current.submit(form({ reviewerSource: 'Email' })));
    await waitFor(() => expect(result.current.check.review).toEqual(review));
    expect(calls.map((c) => c.url)).toEqual(['/api/versions/v1/new-field']);
    act(() => result.current.check.onClear());
    expect(result.current.check.review).toBeNull();
  });
});
