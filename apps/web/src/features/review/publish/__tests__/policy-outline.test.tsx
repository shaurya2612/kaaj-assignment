import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DIFF, PUBLISHED } from '../../../../../test/diff';
import { renderApp } from '../../../../../test/render';
import { VERSION } from '../../../../../test/version';
import { documentSections } from '../document-lines';
import { PolicyOutline } from '../policy-outline';

const sections = documentSections(DIFF, VERSION.rules, VERSION.programs, PUBLISHED.programs);

describe('PolicyOutline', () => {
  it('lists each section with its number of changes, and jumps to it', async () => {
    const target = document.createElement('section');
    target.id = 'policy-est';
    target.scrollIntoView = vi.fn();
    document.body.append(target);
    renderApp(<PolicyOutline sections={sections} showChanges />);
    expect(screen.getAllByLabelText('2 changes')).toHaveLength(2);
    expect(screen.getAllByLabelText('1 change')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: /Established Practice/ }));
    expect(target.scrollIntoView).toHaveBeenCalled();
    target.remove();
  });

  it('shows no counts when there is nothing to compare with', () => {
    renderApp(<PolicyOutline sections={sections} showChanges={false} />);
    expect(screen.queryByLabelText(/changes?$/)).not.toBeInTheDocument();
  });
});
