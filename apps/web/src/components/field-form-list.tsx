/** Renders active form fields, automatically hiding any field whose `askWhen` condition is false. */
import { isFieldAsked } from '@lender-match/core/browser';
import type { Field, Taxonomy } from '@/lib/api-types';
import { FieldInput } from './field-input';

type FieldFormListProps = {
  fields: readonly Field[];
  values: Readonly<Record<string, unknown>>;
  taxonomy?: Taxonomy;
  errors?: Readonly<Record<string, string>>;
  onChange: (key: string, value: unknown) => void;
};

export function FieldFormList({ fields, values, taxonomy, errors, onChange }: FieldFormListProps) {
  const visible = fields.filter((field) => isFieldAsked(field, values));
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {visible.map((field) => (
        <FieldInput
          key={field.key}
          field={field}
          value={values[field.key]}
          taxonomy={taxonomy}
          error={errors?.[field.key]}
          onChange={(val) => onChange(field.key, val)}
        />
      ))}
    </div>
  );
}
