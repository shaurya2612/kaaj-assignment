import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../../test/catalog';
import { DIFF, PUBLISHED } from '../../../../../test/diff';
import { renderApp } from '../../../../../test/render';
import { VERSION } from '../../../../../test/version';
import { documentSections } from '../document-lines';
import { PolicyDocument } from '../policy-document';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const sections = documentSections(DIFF, VERSION.rules, VERSION.programs, PUBLISHED.programs);

describe('PolicyDocument', () => {
  it('in Changes, shows changes and folds unchanged rules, which open in place', async () => {
    renderApp(<PolicyDocument sections={sections} vocab={catalog.vocab} mode="changes" />);
    const everyDeal = screen.getByRole('region', { name: 'For every deal' });
    expect(everyDeal).toHaveTextContent('Added: Loan amount must be at most $750,000.');
    expect(everyDeal).not.toHaveTextContent('State can');
    await userEvent.click(within(everyDeal).getByRole('button', { name: '··· 1 unchanged rule' }));
    expect(everyDeal).toHaveTextContent('State can');
  });

  it('heads each section with who it’s for and how the program changed', () => {
    renderApp(<PolicyDocument sections={sections} vocab={catalog.vocab} mode="whole" />);
    const est = screen.getByRole('region', { name: 'Established Practice' });
    expect(est).toHaveTextContent('Program changed');
    expect(est).toHaveTextContent('For deals where Years in business is at least 3 years.');
    expect(est).toHaveTextContent('Changed its rate note.');
    expect(within(est).getByText('Required')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'New Practice' })).toHaveTextContent('Nothing of its own');
    expect(screen.getByRole('region', { name: 'Startup' })).toHaveTextContent('Program removed');
  });
});
