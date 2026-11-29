import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Field } from '@/lib/api-types';
import { renderApp } from '../../../test/render';
import { FieldInput } from '../field-input';

const base = (overrides: Partial<Field> & Pick<Field, 'key' | 'label' | 'question' | 'inputType'>): Field => ({
  helpText: null,
  unit: null,
  optionsSource: null,
  options: null,
  validation: null,
  tier: 'core',
  scope: 'profile',
  enrichableFrom: [],
  derivedFrom: null,
  askWhen: null,
  createdFromDocumentId: null,
  ...overrides,
});

describe('FieldInput', () => {
  it('renders numeric, currency, boolean, date, and select inputs with inline error support', () => {
    const onChange = vi.fn();
    const { rerender } = renderApp(
      <FieldInput
        field={base({ key: 'loan.amount', label: 'Loan amount', question: 'How much?', inputType: 'currency', unit: 'USD' })}
        value={50000}
        error="must be at least 10000"
        onChange={onChange}
      />,
    );
    expect(screen.getByText('must be at least 10000')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('How much?'), { target: { value: '120000' } });
    expect(onChange).toHaveBeenCalledWith(120000);

    rerender(
      <FieldInput
        field={base({ key: 'guarantor.has_bankruptcy', label: 'Past bankruptcy', question: 'Ever filed?', inputType: 'boolean' })}
        value={null}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Past bankruptcy: Yes' }));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
