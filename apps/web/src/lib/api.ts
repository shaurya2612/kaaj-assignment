/**
 * The API client: every call goes through `/api` (proxied to the API in development), and a failed
 * call throws an ApiError carrying the API's error code, message and field problems (D-050).
 */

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

export type Lender = { id: string; slug: string; name: string; publishedVersion: { versionNo: number } | null; versions: { id: string }[] };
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
export type VersionSummary = {
  id: string;
  versionNo: number;
  rules: { flags: unknown[] }[];
  programs: unknown[];
  unmapped: { category: string; resolution: string | null }[];
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, init);
  if (res.ok) return (res.status === 204 ? null : await res.json()) as T;
  const body = (await res.json().catch(() => null)) as { error?: ApiErrorBody } | null;
  throw new ApiError(res.status, body?.error ?? { code: 'network', message: `The server answered ${res.status}.` });
}

/** The lender is an existing one (a policy update) or a new name. */
export type LenderChoice = { kind: 'existing'; id: string; name: string } | { kind: 'new'; name: string };

export const api = {
  lenders: () => request<Lender[]>('/lenders'),
  recentDocuments: () => request<RecentDocument[]>('/documents'),
  document: (id: string) => request<DocumentStatus>(`/documents/${id}`),
  version: (id: string) => request<VersionSummary>(`/versions/${id}`),
  retry: (documentId: string) => request<Started>(`/documents/${documentId}/retry`, { method: 'POST' }),
  upload(file: File, lender: LenderChoice | null) {
    const form = new FormData();
    if (lender?.kind === 'existing') form.append('lenderId', lender.id);
    if (lender?.kind === 'new') form.append('lenderName', lender.name);
    form.append('file', file);
    return request<Started>('/documents', { method: 'POST', body: form });
  },
};
