import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../../../test/render';
import { RuleSearchBox } from '../rule-search-box';

function Harness() {
  const [q, setQ] = useState('');
  return <RuleSearchBox value={q} onChange={setQ} />;
}

describe('RuleSearchBox', () => {
  it('types a search and empties it with Escape or the × button', async () => {
    renderApp(<Harness />);
    const box = screen.getByRole('searchbox', { name: 'Search policy rules' });
    await userEvent.type(box, 'fico');
    expect(box).toHaveValue('fico');
    await userEvent.keyboard('{Escape}');
    expect(box).toHaveValue('');
    await userEvent.type(box, 'tier');
    await userEvent.click(screen.getByRole('button', { name: 'Empty the search box' }));
    expect(box).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Empty the search box' })).not.toBeInTheDocument();
  });
});
