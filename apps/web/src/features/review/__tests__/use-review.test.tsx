import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { stubApi } from '../../../../test/render';
import { useCatalog, useReviewActions } from '../use-review';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);

describe('useCatalog', () => {
  it('builds the catalog once fields and taxonomy have loaded', async () => {
    stubApi({ 'GET /field-definitions': FIELDS, 'GET /taxonomy': TAXONOMY });
    const { result } = renderHook(() => useCatalog(), { wrapper });
    await waitFor(() => expect(result.current.catalog).toBeDefined());
    expect(result.current.catalog!.field('guarantor.fico')?.label).toBe('Guarantor credit score');
  });
});

describe('useReviewActions', () => {
  it('checks a new question through the guarded route, treating a refusal as an answer', async () => {
    const review = { verdict: 'irrelevant', reason: 'No.', duplicateOf: null, suggestion: null };
    const calls = stubApi({ 'POST /unmapped/c1/new-field': { field: null, review } });
    const { result } = renderHook(() => useReviewActions('v1'), { wrapper });
    expect(await result.current.addQuestion.mutateAsync({ clauseId: 'c1', field: { key: 'loan.x' } })).toEqual({ field: null, review });
    expect(JSON.parse(String(calls[0]!.init!.body))).toEqual({ field: { key: 'loan.x' }, useAnyway: false });
  });

  it('undoes a decision on a sentence', async () => {
    const calls = stubApi({ 'POST /unmapped/c1/reopen': { id: 'c1' } });
    const { result } = renderHook(() => useReviewActions('v1'), { wrapper });
    await result.current.reopenClause.mutateAsync('c1');
    expect(calls.map((c) => c.url)).toEqual(['/api/unmapped/c1/reopen']);
  });

  it('publishes the version', async () => {
    const calls = stubApi({ 'POST /versions/v1/publish': { archivedVersionId: null } });
    const { result } = renderHook(() => useReviewActions('v1'), { wrapper });
    await result.current.publish.mutateAsync();
    expect(calls.map((c) => c.url)).toEqual(['/api/versions/v1/publish']);
  });
});
