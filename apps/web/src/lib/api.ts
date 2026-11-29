/**
 * The API client: every call goes through `/api` (proxied to the API in development), and a failed
 * call throws an ApiError carrying the API's error code, message and field problems (D-050).
 */

import type { Field, FieldReview, LenderSummary, Program, ReviewRule, Resolution, Taxonomy, Version, VersionDiff } from './api-types';

export type ApiErrorBody = { code: string; message: string; fields?: { path: string; message: string }[] };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiErrorBody,
  ) {
    super(body.message);
  }
}

export type RunStatus = 'queued' | 'extracting' | 'validating' | 'pending_review' | 'failed';

export type Lender = LenderSummary;
export type RecentDocument = { id: string; filename: string; lenderName: string | null; pageCount: number | null; status: RunStatus; lastRunAt: string };
export type Run = {
  id: string;
  status: RunStatus;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  draftVersionId: string | null;
};
export type DocumentStatus = { id: string; filename: string; lenderName: string | null; pageCount: number | null; uploadedAt: string; runs: Run[] };
export type Started = { documentId: string; extractionRunId: string; duplicateDocument: boolean };
export type * from './api-types';

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, init);
  if (res.ok) return (res.status === 204 ? null : await res.json()) as T;
  const body = (await res.json().catch(() => null)) as { error?: ApiErrorBody } | null;
  throw new ApiError(res.status, body?.error ?? { code: 'network', message: `The server answered ${res.status}.` });
}

export const json = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
});

/** The lender is an existing one (a policy update) or a new name. */
export type LenderChoice = { kind: 'existing'; id: string; name: string } | { kind: 'new'; name: string };

export const api = {
  lenders: () => request<Lender[]>('/lenders'),
  recentDocuments: () => request<RecentDocument[]>('/documents'),
  document: (id: string) => request<DocumentStatus>(`/documents/${id}`),
  version: (id: string) => request<Version>(`/versions/${id}`),
  /** Active fields, plus the draft's own provisional questions when given its version (D-056). */
  fields: (versionId?: string) => request<Field[]>(`/field-definitions${versionId ? `?versionId=${versionId}` : ''}`),
  taxonomy: () => request<Taxonomy>('/taxonomy'),
  updateRule: (id: string, patch: Record<string, unknown>) => request<ReviewRule>(`/rules/${id}`, json('PATCH', patch)),
  resolveClause: (id: string, body: Resolution) => request<{ resolvedRuleId: string | null }>(`/unmapped/${id}/resolve`, json('POST', body)),
  reopenClause: (id: string) => request<{ id: string }>(`/unmapped/${id}/reopen`, json('POST')),
  /** Adds a policy rule to a draft; without a PDF sentence it needs `reviewerSource` (D-059). */
  addRule: (versionId: string, rule: Record<string, unknown>) => request<ReviewRule>(`/versions/${versionId}/rules`, json('POST', rule)),
  deleteRule: (id: string) => request<null>(`/rules/${id}`, json('DELETE')),
  /** Changes a draft's program, e.g. its name (D-070). */
  updateProgram: (id: string, patch: Record<string, unknown>) => request<Program>(`/programs/${id}`, json('PATCH', patch)),
  /** Checks a new question for a rule added without a sentence, against the reviewer's note (D-059). */
  addDraftQuestion: (versionId: string, field: Record<string, unknown>, reviewerSource: string, useAnyway = false) =>
    request<{ field: Field | null; review: FieldReview }>(`/versions/${versionId}/new-field`, json('POST', { field, reviewerSource, useAnyway })),
  /** Checks a new question for a sentence and saves it if it passes (D-055). */
  addQuestion: (clauseId: string, field: Record<string, unknown>, useAnyway = false) =>
    request<{ field: Field | null; review: FieldReview }>(`/unmapped/${clauseId}/new-field`, json('POST', { field, useAnyway })),
  /** What changed compared with the lender's published version (D-048); `diff` is null when there's nothing to compare with. */
  diff: (versionId: string) => request<VersionDiff>(`/versions/${versionId}/diff`),
  /** Copies a version into a new draft: how a published policy is changed (D-010). */
  cloneVersion: (versionId: string) => request<{ policyVersionId: string; versionNo: number }>(`/versions/${versionId}/clone`, json('POST')),
  publish: (versionId: string) => request<{ archivedVersionId: string | null }>(`/versions/${versionId}/publish`, json('POST')),
  /** The stored PDF, opened at a page by the browser's own viewer, fitted to width without the sidebar. */
  documentFileUrl: (documentId: string, page = 1) => `/api/documents/${documentId}/file#page=${page}&navpanes=0&view=FitH`,
  retry: (documentId: string) => request<Started>(`/documents/${documentId}/retry`, { method: 'POST' }),
  upload(file: File, lender: LenderChoice | null) {
    const form = new FormData();
    if (lender?.kind === 'existing') form.append('lenderId', lender.id);
    if (lender?.kind === 'new') form.append('lenderName', lender.name);
    form.append('file', file);
    return request<Started>('/documents', { method: 'POST', body: form });
  },
};
