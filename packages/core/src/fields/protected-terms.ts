/**
 * The fixed fair-lending list (D-039): words that mark a question about a protected characteristic
 * under ECOA and Regulation B. Checked in code, so it doesn't depend on the model noticing. US
 * citizenship is allowed (lenders ask it). Age only counts for people: "equipment age" is fine.
 * A safety net for a person to review, not a legal ruling.
 */
const TERMS: { pattern: RegExp; label: string }[] = [
  { pattern: /\brac(e|es|ial)\b|\bethnic/i, label: 'race or ethnicity' },
  { pattern: /\bcolou?r of (their|his|her) skin\b|\bskin colou?r/i, label: 'colour' },
  { pattern: /\brelig/i, label: 'religion' },
  { pattern: /\bnational origin\b|\bnationality\b|\bcountry of birth\b/i, label: 'national origin' },
  { pattern: /\bsex\b|\bgender\b|\bpregnan/i, label: 'sex' },
  { pattern: /\bmarital\b|\bmarried\b|\bspous|\bdivorc|\bwidow/i, label: 'marital status' },
  { pattern: /\bpublic assistance\b|\bwelfare\b|\bfood stamps\b|\bsnap benefits\b/i, label: 'receipt of public assistance' },
  { pattern: /\bdisabilit|\bhandicap/i, label: 'disability' },
];
const AGE = /\bage\b|\bdate of birth\b|\bhow old\b|\bbirth ?date\b/i;

/** The protected characteristic a proposed field's wording touches, or null. */
export function protectedTermIn(field: { key: string; label: string; question: string }): string | null {
  const text = `${field.key.replace(/[._]/g, ' ')} ${field.label} ${field.question}`;
  const hit = TERMS.find((t) => t.pattern.test(text));
  if (hit) return hit.label;
  return !field.key.startsWith('equipment.') && AGE.test(text) ? 'age' : null;
}
