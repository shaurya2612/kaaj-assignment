/** Centralized client-side routes for the landing page, lender portal and business portal (D-073). */

export const HOME_PATH = '/';

export const lenderPaths = {
  root: '/lenders',
  list: '/lenders',
  upload: '/lenders/upload',
  uploadStatus: (documentId: string) => `/lenders/uploads/${documentId}`,
  uploadStatusPattern: '/lenders/uploads/:id',
  detail: (lenderId: string) => `/lenders/${lenderId}`,
  detailPattern: '/lenders/:id',
  review: (versionId: string) => `/lenders/versions/${versionId}`,
  reviewPattern: '/lenders/versions/:id',
} as const;

export const businessPaths = {
  root: '/businesses',
  list: '/businesses',
  create: '/businesses/new',
  detail: (businessId: string) => `/businesses/${businessId}`,
  detailPattern: '/businesses/:id',
  newApplication: (businessId: string) => `/businesses/${businessId}/applications/new`,
  newApplicationPattern: '/businesses/:id/applications/new',
  application: (businessId: string, applicationId: string) =>
    `/businesses/${businessId}/applications/${applicationId}`,
  applicationPattern: '/businesses/:id/applications/:appId',
} as const;
