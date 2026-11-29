/** API client for businesses, loan applications, form fields, underwriting runs, and follow-up answers. */
import { json, request } from './api';
import type {
  ApplicationDetail,
  ApplicationResults,
  ApplicationSummary,
  BusinessDetail,
  BusinessQuestions,
  BusinessSummary,
  LenderFollowUpResponse,
  RankedFormField,
  SavedBusinessAnswers,
  UnderwritingRun,
} from './business-api-types';

export type * from './business-api-types';

export const businessApi = {
  listBusinesses: () => request<BusinessSummary[]>('/businesses'),
  getBusiness: (id: string) => request<BusinessDetail>(`/businesses/${id}`),
  createBusiness: (body: { name: string; answers: Record<string, unknown> }) =>
    request<BusinessDetail>('/businesses', json('POST', body)),
  updateBusiness: (id: string, body: { name?: string; answers?: Record<string, unknown> }) =>
    request<BusinessDetail>(`/businesses/${id}`, json('PATCH', body)),

  listApplications: (businessId?: string) =>
    request<ApplicationSummary[]>(`/applications${businessId ? `?businessId=${businessId}` : ''}`),
  getApplication: (id: string) => request<ApplicationDetail>(`/applications/${id}`),
  createApplication: (businessId: string, answers: Record<string, unknown>) =>
    request<ApplicationDetail>(`/businesses/${businessId}/applications`, json('POST', { answers })),
  updateApplication: (id: string, answers: Record<string, unknown>) =>
    request<ApplicationDetail>(`/applications/${id}`, json('PATCH', { answers })),
  deleteApplication: (id: string) => request<null>(`/applications/${id}`, json('DELETE')),
  withdrawApplication: (id: string) => request<ApplicationDetail>(`/applications/${id}/withdraw`, json('POST')),

  formFields: (params: { scope?: 'profile' | 'deal'; tier?: 'core' | 'extended'; ranked?: boolean } = {}) => {
    const qs = new URLSearchParams();
    if (params.scope) qs.set('scope', params.scope);
    if (params.tier) qs.set('tier', params.tier);
    if (params.ranked) qs.set('ranked', 'true');
    const suffix = qs.toString();
    return request<RankedFormField[]>(`/form-fields${suffix ? `?${suffix}` : ''}`);
  },

  submitApplication: (id: string, options?: { failOnceLender?: string; alwaysFailLender?: string }) =>
    request<{ runId: string; hatchetRunId: string }>(`/applications/${id}/submit`, json('POST', options)),
  getRun: (runId: string) => request<UnderwritingRun>(`/runs/${runId}`),
  getResults: (applicationId: string) => request<ApplicationResults>(`/applications/${applicationId}/results`),
  getLenderQuestions: (applicationId: string, lenderId: string) =>
    request<LenderFollowUpResponse>(`/applications/${applicationId}/lenders/${lenderId}/questions`),
  saveFollowUpAnswers: (applicationId: string, answers: Record<string, unknown>) =>
    request<{ savedKeys: string[]; affectedLenderIds: string[]; runId: string | null }>(
      `/applications/${applicationId}/answers`,
      json('POST', { answers }),
    ),
  getBusinessQuestions: (businessId: string) => request<BusinessQuestions>(`/businesses/${businessId}/questions`),
  saveBusinessAnswers: (businessId: string, answers: Record<string, unknown>) =>
    request<SavedBusinessAnswers>(`/businesses/${businessId}/answers`, json('POST', { answers })),
};
