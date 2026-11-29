/** TanStack Query hooks for the business portal: businesses, form fields, applications, runs, and results. */
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { businessApi } from '@/lib/business-api';

export const businessKeys = {
  all: ['businesses'] as const,
  detail: (id: string) => ['businesses', id] as const,
  questions: (id: string) => ['businesses', id, 'questions'] as const,
  application: (id: string) => ['applications', id] as const,
  results: (id: string) => ['applications', id, 'results'] as const,
  run: (id: string) => ['runs', id] as const,
  formFields: (scope?: string, tier?: string, ranked?: boolean) => ['form-fields', scope, tier, ranked] as const,
  taxonomy: ['taxonomy'] as const,
};

const ACTIVE_RUN = new Set(['queued', 'validating', 'evaluating']);

export function useBusinesses() {
  return useQuery({ queryKey: businessKeys.all, queryFn: businessApi.listBusinesses });
}

export function useBusiness(id: string) {
  return useQuery({ queryKey: businessKeys.detail(id), queryFn: () => businessApi.getBusiness(id), enabled: !!id });
}

export function useFormFields(params: { scope?: 'profile' | 'deal'; tier?: 'core' | 'extended'; ranked?: boolean }) {
  return useQuery({
    queryKey: businessKeys.formFields(params.scope, params.tier, params.ranked),
    queryFn: () => businessApi.formFields(params),
  });
}

export function useTaxonomy() {
  return useQuery({ queryKey: businessKeys.taxonomy, queryFn: api.taxonomy, staleTime: 5 * 60_000 });
}

export function useApplication(id: string) {
  return useQuery({ queryKey: businessKeys.application(id), queryFn: () => businessApi.getApplication(id), enabled: !!id });
}

export function useApplicationResults(id: string) {
  return useQuery({ queryKey: businessKeys.results(id), queryFn: () => businessApi.getResults(id), enabled: !!id });
}

export function useUnderwritingRun(runId: string | null) {
  return useQuery({
    queryKey: businessKeys.run(runId ?? ''),
    queryFn: () => businessApi.getRun(runId!),
    enabled: !!runId,
    refetchInterval: (query) => (query.state.data && ACTIVE_RUN.has(query.state.data.status) ? 1500 : false),
  });
}

/** The business page's useful questions; refreshes while a re-check it started is still running (D-094). */
export function useBusinessQuestions(id: string) {
  return useQuery({
    queryKey: businessKeys.questions(id),
    queryFn: () => businessApi.getBusinessQuestions(id),
    enabled: !!id,
    refetchInterval: (query) => (query.state.data?.checking ? 1500 : false),
  });
}
