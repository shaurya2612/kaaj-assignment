import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { DIFF, diffApi } from '../../../../test/diff';
import { stubApi } from '../../../../test/render';
import { VERSION } from '../../../../test/version';
import { useChanges, useDiff } from '../use-changes';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);

describe('useDiff', () => {
  it('loads the comparison with the published version', async () => {
    stubApi(diffApi());
    const { result } = renderHook(() => useDiff('v1'), { wrapper });
    await waitFor(() => expect(result.current.data?.diff).toEqual(DIFF));
  });
});

describe('useChanges', () => {
  it('names programs from both the draft and the published version', async () => {
    stubApi(diffApi());
    const { result } = renderHook(() => useChanges('v1', VERSION.programs), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.publishedNo).toBe(1);
    expect(result.current.programName('est')).toBe('Established Practice');
    expect(result.current.programName('gone')).toBe('Startup');
    expect(result.current.programName(null)).toBeNull();
  });

  it('doesn’t load a published version when there is none', async () => {
    const calls = stubApi(diffApi({ publishedVersionId: null, diff: null }));
    const { result } = renderHook(() => useChanges('v1', VERSION.programs), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.hasPublished).toBe(false);
    expect(calls.map((c) => c.url)).toEqual(['/api/versions/v1/diff']);
  });
});
