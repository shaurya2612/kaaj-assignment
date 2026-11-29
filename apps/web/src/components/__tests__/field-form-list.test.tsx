import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Field } from '@/lib/api-types';
import { renderApp } from '../../../test/render';
import { FieldFormList } from '../field-form-list';

const fields: Field[] = [
  {
    key: 'guarantor.has_bankruptcy',
    label: 'Past bankruptcy',
    question: 'Has the guarantor ever filed for bankruptcy?',
    helpText: null,
    inputType: 'boolean',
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
  },
  {
    key: 'guarantor.bankruptcy_discharge_date',
    label: 'Bankruptcy discharge date',
    question: 'When was it discharged?',
    helpText: null,
    inputType: 'date',
    unit: null,
    optionsSource: null,
    options: null,
    validation: null,
    tier: 'core',
    scope: 'profile',
    enrichableFrom: [],
    derivedFrom: null,
    askWhen: { '==': [{ var: 'guarantor.has_bankruptcy' }, true] },
    createdFromDocumentId: null,
  },
];

describe('FieldFormList', () => {
  it('hides fields whose askWhen is false and reveals them when true', () => {
    const { rerender } = renderApp(
      <FieldFormList fields={fields} values={{ 'guarantor.has_bankruptcy': false }} onChange={vi.fn()} />,
    );
    expect(screen.getByText('Has the guarantor ever filed for bankruptcy?')).toBeInTheDocument();
    expect(screen.queryByText('When was it discharged?')).not.toBeInTheDocument();

    rerender(<FieldFormList fields={fields} values={{ 'guarantor.has_bankruptcy': true }} onChange={vi.fn()} />);
    expect(screen.getByText('When was it discharged?')).toBeInTheDocument();
  });
});
