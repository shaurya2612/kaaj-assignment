import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { clause, rule } from '../../../../test/version';
import { ChangedRow, SentenceRow, StatusRow } from '../decision-rows';

const props = { catalog: buildCatalog(FIELDS, TAXONOMY), programName: () => undefined, readOnly: false, busy: false };
const fico = (value: number) => rule({ id: 'r1', operator: 'min', field: 'guarantor.fico', value, severity: 'hard' });

describe('ChangedRow', () => {
  it('shows the change beside what the reading said, and puts it back', async () => {
    const onPutBack = vi.fn();
    const { id: _i, original: _o, ...asRead } = fico(700);
    render(<ChangedRow rule={{ ...fico(720), reviewStatus: 'edited', original: asRead }} onPutBack={onPutBack} {...props} />);
    const part = (label: string) => screen.getByText(label).parentElement!;
    expect(part('Policy rule now')).toHaveTextContent('RequiredGuarantor credit score at least 720');
    expect(part('Policy rule before your change')).toHaveTextContent('RequiredGuarantor credit score at least 700');
    expect(part('Sentence from the policy')).toHaveTextContent('“Minimum FICO 680.”');
    await userEvent.click(screen.getByRole('button', { name: 'Put it back' }));
    expect(onPutBack).toHaveBeenCalled();
  });

  it('says when the earlier version wasn’t kept, with nothing to put back', () => {
    render(<ChangedRow rule={{ ...fico(720), reviewStatus: 'edited' }} onPutBack={() => {}} {...props} />);
    expect(screen.getByText('The earlier version wasn’t kept.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Put it back' })).toBeNull();
  });
});

describe('SentenceRow', () => {
  it('says what was decided, with the requirement it became, and undoes it', async () => {
    const onUndo = vi.fn();
    render(<SentenceRow decided={{ clause: clause({ resolution: 'new_field', resolvedRuleId: 'r1' }), rule: fico(700) }} onUndo={onUndo} {...props} />);
    expect(screen.getByText('Turned into a policy rule')).toBeInTheDocument();
    expect(screen.getByText('Policy rule added').parentElement).toHaveTextContent('RequiredGuarantor credit score at least 700');
    await userEvent.click(screen.getByRole('button', { name: 'Undo this decision' }));
    expect(onUndo).toHaveBeenCalled();
  });

  it('says when the requirement uses a question new in this draft (D-056)', () => {
    const catalog = buildCatalog([...FIELDS, { ...FIELDS[5]!, key: 'guarantor.owns_home', label: 'Owns home', status: 'provisional' }], TAXONOMY);
    const rule = { ...fico(700), operator: 'is_true', field: 'guarantor.owns_home', value: null } as never;
    render(<SentenceRow decided={{ clause: clause({ resolution: 'new_field' }), rule }} onUndo={() => {}} {...props} catalog={catalog} />);
    expect(screen.getByText(/“Owns home” is a new question\. Only this draft uses it until you publish/)).toBeInTheDocument();
  });

  it('shows the reason for a sentence marked not needed, without undo once published', () => {
    render(<SentenceRow decided={{ clause: clause({ resolution: 'dismissed', resolutionNote: 'Covered' }), rule: null }} onUndo={() => {}} {...props} readOnly />);
    expect(screen.getByText('Not needed')).toBeInTheDocument();
    expect(screen.getByText('Reason: Covered')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Undo/ })).toBeNull();
  });
});

describe('StatusRow', () => {
  it('shows the requirement and undoes the decision', async () => {
    const onUndo = vi.fn();
    render(<StatusRow rule={fico(700)} onUndo={onUndo} {...props} />);
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalled();
  });
});
