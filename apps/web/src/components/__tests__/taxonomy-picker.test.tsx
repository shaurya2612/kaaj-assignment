import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../../test/render';
import { TaxonomyPicker } from '../taxonomy-picker';

describe('TaxonomyPicker', () => {
  it('opens searchable options and calls onChange when an option is selected', async () => {
    const onChange = vi.fn();
    renderApp(
      <TaxonomyPicker
        id="ind"
        value={null}
        options={[
          { value: 'construction', label: 'Construction' },
          { value: 'healthcare', label: 'Healthcare' },
        ]}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByText('Construction'));
    expect(onChange).toHaveBeenCalledWith('construction');
  });
});
