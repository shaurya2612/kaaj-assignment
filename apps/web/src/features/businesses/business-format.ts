/** Plain-language formatting and validation-error mapping helpers for business portal screens. */
import { ApiError } from '@/lib/api';
import type { Field, Taxonomy } from '@/lib/api-types';
import type { ApplicationStatus } from '@/lib/business-api-types';

const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export function extractFieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError) || !err.body.fields?.length) return {};
  const out: Record<string, string> = {};
  for (const issue of err.body.fields) {
    const key = issue.path.replace(/^body\.answers\./, '').replace(/^body\./, '');
    out[key] = issue.message;
  }
  return out;
}

export function taxonomyLabel(code: string | null | undefined, kind: 'industry' | 'equipment', taxonomy?: Taxonomy): string {
  if (!code) return '—';
  const list = kind === 'industry' ? taxonomy?.industries : taxonomy?.equipmentTypes;
  return list?.find((t) => t.code === code)?.label ?? code;
}

export function formatMoney(amount: number | null | undefined): string {
  return typeof amount === 'number' && Number.isFinite(amount) ? USD.format(amount) : '—';
}

export function formatAnswer(field: Field, value: unknown, taxonomy?: Taxonomy): string {
  if (value === null || value === undefined || value === '') return 'Not provided';
  if (field.inputType === 'boolean') return value ? 'Yes' : 'No';
  if (field.inputType === 'currency' && typeof value === 'number') return USD.format(value);
  if (field.inputType === 'percent' && typeof value === 'number') return `${value}%`;
  if (field.optionsSource === 'taxonomy:industry') return taxonomyLabel(String(value), 'industry', taxonomy);
  if (field.optionsSource === 'taxonomy:equipment') return taxonomyLabel(String(value), 'equipment', taxonomy);
  if (field.options?.length) return field.options.find((o) => o.value === String(value))?.label ?? String(value);
  if (field.unit && typeof value === 'number') return `${value} ${field.unit}`;
  return String(value);
}

export function applicationStatusLabel(status: ApplicationStatus): string {
  if (status === 'submitted') return 'Checked';
  if (status === 'withdrawn') return 'Withdrawn';
  return 'Draft';
}
