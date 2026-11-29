import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { VERSION } from '../../../../test/version';
import { RenameProgram } from '../rename-program';

const program = VERSION.programs[0]!;

describe('RenameProgram', () => {
  it('renames the program from a dialog with its name filled in (D-070)', async () => {
    const calls = stubApi({ 'PATCH /programs/p2': { ...program, name: 'Start-up Practice' } });
    renderApp(<RenameProgram program={program} programs={VERSION.programs} versionId="v1" />);
    await userEvent.click(screen.getByRole('button', { name: 'Rename New Practice' }));
    const input = screen.getByLabelText('Program name');
    expect(input).toHaveValue('New Practice');
    expect(screen.getByRole('button', { name: 'Save name' })).toBeDisabled();
    await userEvent.clear(input);
    await userEvent.type(input, 'Established Practice');
    expect(screen.getByText('Another program already has this name.')).toBeInTheDocument();
    await userEvent.clear(input);
    await userEvent.type(input, 'Start-up Practice');
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(calls.map((c) => [c.init?.method, c.url, c.init?.body])).toContainEqual(['PATCH', '/api/programs/p2', '{"name":"Start-up Practice"}']);
    expect(await screen.findByRole('button', { name: 'Rename New Practice' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
