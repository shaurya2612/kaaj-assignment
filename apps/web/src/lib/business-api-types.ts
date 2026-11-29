/** Business and loan-application API shapes for the business portal. */
import type { Field } from './api-types';

export type * from './underwriting-api-types';

export type ApplicationStatus = 'draft' | 'submitted' | 'withdrawn';

export type BusinessSummary = {
  id: string;
  name: string;
  state: string | null;
  industry: string | null;
  createdAt: string;
  updatedAt: string;
  latestApplication: { id: string; status: ApplicationStatus; submittedAt: string | null; createdAt: string } | null;
};

export type ApplicationSummary = {
  id: string;
  businessId: string;
  businessName?: string;
  status: ApplicationStatus;
  submittedAt: string | null;
  withdrawnAt: string | null;
  createdAt: string;
  updatedAt: string;
  amount?: number | null;
  equipmentType?: string | null;
};

export type BusinessDetail = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  answers: Record<string, unknown>;
  applications: ApplicationSummary[];
};

export type ApplicationDetail = ApplicationSummary & {
  businessName: string;
  profileAnswers: Record<string, unknown>;
  dealAnswers: Record<string, unknown>;
  answers: Record<string, unknown>;
};

export type RankedFormField = Field & { impactScore?: number; lendersChecked?: number; hardRules?: number };
