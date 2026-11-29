import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { rule } from '../../../../test/version';
import { RulePreview, RuleText, SeverityPill } from '../rule-text';

const vocab = buildCatalog(FIELDS, TAXONOMY).vocab;
const fico = rule({ id: 'r1', operator: 'min', field: 'guarantor.fico', value: 700, severity: 'soft', appliesWhen: { '>=': [{ var: 'loan.amount' }, 1000] } });

describe('SeverityPill', () => {
  it('names the strictness and explains it (D-057)', async () => {
    render(<SeverityPill severity="hard" />);
    await userEvent.tab();
    expect(screen.getByText('Required')).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('isn’t eligible for this lender');
  });
});

describe('RuleText', () => {
  it('shows the pill, the program, what is checked, and when', () => {
    render(<RuleText rule={fico} vocab={vocab} programName="Gold" />);
    expect(screen.getByText('Preferred')).toBeInTheDocument();
    expect(screen.getByText('Gold')).toBeInTheDocument();
    expect(screen.getByText('Guarantor credit score at least 700')).toBeInTheDocument();
    expect(screen.getByText('when Loan amount is at least $1,000')).toBeInTheDocument();
  });
});

describe('RulePreview', () => {
  it('labels the rule a form will add as a policy rule', () => {
    render(<RulePreview rule={fico} vocab={vocab} />);
    expect(screen.getByLabelText('Preview')).toHaveTextContent('Policy rule');
  });
});
