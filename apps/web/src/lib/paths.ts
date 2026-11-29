/** Centralized client-side routes for the landing page, lender portal and business portal (D-073). */

export const HOME_PATH = '/';

export const lenderPaths = {
  root: '/lenders',
  list: '/lenders',
  upload: '/lenders/upload',
  uploadFor: (lenderId: string) => `/lenders/upload?lender=${encodeURIComponent(lenderId)}`,
  uploadStatus: (documentId: string) => `/lenders/uploads/${documentId}`,
  uploadStatusPattern: '/lenders/uploads/:id',
  detail: (lenderId: string) => `/lenders/${lenderId}`,
  detailPattern: '/lenders/:id',
  review: (versionId: string) => `/lenders/versions/${versionId}`,
  reviewPattern: '/lenders/versions/:id',
  publish: (versionId: string) => `/lenders/versions/${versionId}/publish`,
  publishPattern: '/lenders/versions/:id/publish',
} as const;

type EditOptions = { missing?: readonly string[]; from?: string; check?: string };

/**
 * `?missing=a,b&from=/path&check=<applicationId>`: questions to highlight on an edit page, where to go
 * after saving, and which loan request to check lenders for once saved.
 */
function editQuery(opts?: EditOptions): string {
  const q = new URLSearchParams();
  if (opts?.missing?.length) q.set('missing', opts.missing.join(','));
  if (opts?.from) q.set('from', opts.from);
  if (opts?.check) q.set('check', opts.check);
  const s = q.toString();
  return s ? `?${s}` : '';
}

export const businessPaths = {
  root: '/businesses',
  list: '/businesses',
  create: '/businesses/new',
  detail: (businessId: string) => `/businesses/${businessId}`,
  detailPattern: '/businesses/:id',
  edit: (businessId: string, opts?: EditOptions) => `/businesses/${businessId}/edit${editQuery(opts)}`,
  editPattern: '/businesses/:id/edit',
  newApplication: (businessId: string) => `/businesses/${businessId}/applications/new`,
  newApplicationPattern: '/businesses/:id/applications/new',
  application: (businessId: string, applicationId: string) =>
    `/businesses/${businessId}/applications/${applicationId}`,
  applicationPattern: '/businesses/:id/applications/:appId',
  editApplication: (businessId: string, applicationId: string, opts?: EditOptions) =>
    `/businesses/${businessId}/applications/${applicationId}/edit${editQuery(opts)}`,
  editApplicationPattern: '/businesses/:id/applications/:appId/edit',
} as const;
