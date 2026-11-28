import { describe, expect, it } from 'vitest';
import { codeEmbeddingText, embeddingTextHash, fieldEmbeddingText } from '../embedding-text';

describe('codeEmbeddingText', () => {
  it('joins kind, label, description and synonyms', () => {
    expect(
      codeEmbeddingText({ kind: 'equipment', label: 'Class 8 truck', description: 'Heavy road tractors.', synonyms: ['Tractor', 'Semi'] }),
    ).toBe('equipment: Class 8 truck. Heavy road tractors. Also called: Semi, Tractor');
  });

  it('sorts synonyms, so the order they were added in does not change the text', () => {
    const text = (synonyms: string[]) => codeEmbeddingText({ kind: 'industry', label: 'Gambling', description: null, synonyms });
    expect(text(['Gaming', 'Casino'])).toBe(text(['Casino', 'Gaming']));
  });

  it('leaves out an empty description and synonym list', () => {
    expect(codeEmbeddingText({ kind: 'industry', label: 'Car wash', description: null, synonyms: [] })).toBe('industry: Car wash');
  });
});

describe('fieldEmbeddingText', () => {
  it('joins label, question and help text without doubled periods', () => {
    expect(fieldEmbeddingText({ label: 'Mileage', question: 'What is the mileage?', helpText: 'From the odometer.' })).toBe(
      'Mileage. What is the mileage?. From the odometer',
    );
  });

  it('skips missing help text', () => {
    expect(fieldEmbeddingText({ label: 'FICO', question: 'Score?', helpText: null })).toBe('FICO. Score?');
  });
});

describe('embeddingTextHash', () => {
  it('changes whenever the text changes', () => {
    expect(embeddingTextHash('a')).toHaveLength(64);
    expect(embeddingTextHash('a')).not.toBe(embeddingTextHash('a '));
  });
});
