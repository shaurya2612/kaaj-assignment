import { describe, expect, it } from 'vitest';
import { buildInput, buildInstructions, PROMPT_VERSION, type PromptField } from '../build-prompt';

const fields: PromptField[] = [
  { key: 'guarantor.fico', label: 'Guarantor credit score', question: 'Score?', inputType: 'number', unit: null, tier: 'core' },
  { key: 'business.years_in_business', label: 'Years in business', question: 'Years.', inputType: 'number', unit: 'years', tier: 'derived' },
  { key: 'equipment.mileage', label: 'Mileage', question: 'Miles?', inputType: 'number', unit: null, tier: 'extended' },
];

describe('buildInstructions', () => {
  const text = buildInstructions(fields);

  it('lists core and derived fields but not extended ones, which are found with tools (D-036)', () => {
    expect(text).toContain('`guarantor.fico` (number): Guarantor credit score. Score?');
    expect(text).toContain('`business.years_in_business` (number, years, derived)');
    expect(text).not.toContain('equipment.mileage');
  });

  it('includes the instructions, the operator reference and the worked example', () => {
    expect(text).toContain('Never invent a value');
    expect(text).toContain('- `rate_adjustment`: percentage points');
    expect(text).toContain('Example Capital');
  });

  it('is identical for the same fields, so prompt caching can reuse it', () => {
    expect(buildInstructions(fields)).toBe(text);
    expect(PROMPT_VERSION).toMatch(/^extract-policy\/v\d+$/);
  });
});

describe('buildInput', () => {
  it('sends the PDF as a file and the page text with page markers', () => {
    const [msg] = buildInput({ filename: 'a.pdf', pdf: new Uint8Array([37, 80, 68, 70]), pages: [{ page: 1, text: 'FICO 700' }, { page: 2, text: 'FAQ' }], lenderName: 'Acme' });
    const [file, text] = msg!.content;
    expect(file).toMatchObject({ type: 'input_file', filename: 'a.pdf', file_data: 'data:application/pdf;base64,JVBERg==' });
    expect(text).toMatchObject({ type: 'input_text' });
    expect((text as { text: string }).text).toBe('Lender: Acme\n\nPage text (copy quotes from here):\n\n---- Page 1 ----\nFICO 700\n\n---- Page 2 ----\nFAQ');
  });

  it('lists existing published program names when re-uploading for an existing lender (D-098)', () => {
    const [msg] = buildInput({
      filename: 'a.pdf',
      pdf: new Uint8Array([37, 80, 68, 70]),
      pages: [{ page: 1, text: 'FICO 700' }],
      lenderName: 'Acme',
      existingPrograms: ['Tier 1', 'Tier 2'],
    });
    const text = (msg!.content[1] as { text: string }).text;
    expect(text).toContain('Lender: Acme');
    expect(text).toContain('Existing published programs for this lender');
    expect(text).toContain('Tier 1, Tier 2');
  });
});
