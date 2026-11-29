/** The business profile questions in their three sections: business, guarantor, business credit. */
import { FieldFormList } from '@/components/field-form-list';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Field, Taxonomy } from '@/lib/api-types';

const SECTIONS = [
  { prefix: 'business.', title: 'Business details', description: 'Basic information about the company.' },
  { prefix: 'guarantor.', title: 'Personal guarantor', description: 'Credit score and credit history of the owner guaranteeing the loan.' },
  { prefix: 'credit.', title: 'Business credit', description: 'PayNet score and past business borrowing (leave PayNet blank if unknown).' },
] as const;

type ProfileSectionsProps = {
  fields: readonly Field[];
  values: Readonly<Record<string, unknown>>;
  taxonomy?: Taxonomy;
  errors: Readonly<Record<string, string>>;
  onChange: (key: string, value: unknown) => void;
};

export function ProfileSections({ fields, values, taxonomy, errors, onChange }: ProfileSectionsProps) {
  return (
    <>
      {SECTIONS.map(({ prefix, title, description }) => {
        const groupFields = fields.filter((f) => f.key.startsWith(prefix));
        if (!groupFields.length) return null;
        return (
          <Card key={prefix} className="shadow-none">
            <CardHeader>
              <CardTitle className="text-base">{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent>
              <FieldFormList fields={groupFields} values={values} taxonomy={taxonomy} errors={errors} onChange={onChange} />
            </CardContent>
          </Card>
        );
      })}
    </>
  );
}
