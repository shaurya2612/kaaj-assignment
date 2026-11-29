/**
 * Assembles the extraction prompt (D-042). The instructions, operators, core and derived fields, and
 * the worked example never change between PDFs, so they come first and prompt caching reuses them.
 */
import { readFileSync } from 'node:fs';
import type { FieldTier, InputType } from '@lender-match/core';
import { operatorReference } from './operators';

/** Bump when the instructions, example or schema change; stored on every extraction run. */
export const PROMPT_VERSION = 'extract-policy/v2';

export type PromptField = { key: string; label: string; question: string; inputType: InputType; unit: string | null; tier: FieldTier };

const read = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8').trim();

const fieldLine = (f: PromptField) => `- \`${f.key}\` (${f.inputType}${f.unit ? `, ${f.unit}` : ''}${f.tier === 'derived' ? ', derived' : ''}): ${f.label}. ${f.question}`;

/** The fixed part of the prompt. Only core and derived fields are listed; the rest are found with tools. */
export function buildInstructions(fields: readonly PromptField[]): string {
  const listed = fields.filter((f) => f.tier !== 'extended');
  return [
    read('instructions.md'),
    `## Operators\n${operatorReference()}`,
    `## Core and derived fields\n${listed.map(fieldLine).join('\n')}`,
    `## Worked example (an invented lender)\nPage text:\n${read('example-page.md')}\n\nOutput:\n\`\`\`json\n${read('example-output.json')}\n\`\`\``,
  ].join('\n\n');
}

export type ExtractionDocument = {
  filename: string;
  pdf: Uint8Array;
  pages: { page: number; text: string }[];
  lenderName: string | null;
  /** Published program names for this lender, so re-uploads reuse them instead of renaming tiers (D-098). */
  existingPrograms?: readonly string[];
};

/** The per-PDF part: the file itself (page images and text) and our page text for quoting. */
export function buildInput(doc: ExtractionDocument) {
  const pageText = doc.pages.map((p) => `---- Page ${p.page} ----\n${p.text}`).join('\n\n');
  const header = [
    doc.lenderName ? `Lender: ${doc.lenderName}` : null,
    doc.existingPrograms?.length
      ? `Existing published programs for this lender (reuse these exact names where the PDF refers to the same program; only add a new name for a genuinely new program, and omit any program no longer in this PDF): ${doc.existingPrograms.join(', ')}`
      : null,
  ]
    .filter(Boolean)
    .join('\n\n');
  return [
    {
      role: 'user' as const,
      content: [
        { type: 'input_file' as const, filename: doc.filename, file_data: `data:application/pdf;base64,${Buffer.from(doc.pdf).toString('base64')}` },
        { type: 'input_text' as const, text: `${header ? `${header}\n\n` : ''}Page text (copy quotes from here):\n\n${pageText}` },
      ],
    },
  ];
}
