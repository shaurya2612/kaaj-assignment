/**
 * The one normalisation used for exact term matching, both when a term is saved and when it's
 * searched (D-037): lowercase, trimmed, runs of spaces collapsed, surrounding punctuation stripped
 * (brackets are kept, so "(Local & Long Haul)" stays balanced).
 * No stemming: "Forklifts" and "Forklift" are different terms, and embeddings bridge them.
 */
export function normalizeTerm(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\s.,;:!?'"*•-]+|[\s.,;:!?'"*•-]+$/g, '');
}
