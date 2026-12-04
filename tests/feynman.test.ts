import { describe, expect, it } from 'vitest';
import { compareText, splitMaterialIntoSections } from '../src/lib/feynman/compare';
import { normalizeText, tokenize } from '../src/lib/feynman/persian';

describe('normalizeText', () => {
  it('normalizes Arabic letter forms to Persian', () => {
    expect(normalizeText('كتاب')).toBe('کتاب');
    expect(normalizeText('يك')).toBe('یک');
  });

  it('removes diacritics and converts Persian digits', () => {
    expect(normalizeText('مُحَمَّد')).toBe('محمد');
    expect(normalizeText('۱۲۳')).toBe('123');
  });

  it('treats ZWNJ as a separator', () => {
    expect(tokenize('می\u200cشود')).toEqual(['می', 'شود']);
  });
});

describe('compareText', () => {
  const source =
    'Photosynthesis converts light energy into chemical energy. Chlorophyll absorbs mostly blue and red light. Oxygen is released as a by-product of splitting water.';

  it('scores an empty answer as zero', () => {
    expect(compareText(source, '').score).toBe(0);
  });

  it('scores a close paraphrase higher than an unrelated answer', () => {
    const close = compareText(
      source,
      'Photosynthesis turns light energy into chemical energy. Chlorophyll absorbs blue and red light, and oxygen is released when water splits.',
    );
    const unrelated = compareText(source, 'I did not read this chapter and I have no idea.');
    expect(close.score).toBeGreaterThan(unrelated.score);
    expect(close.score).toBeGreaterThan(50);
  });

  it('reports missing keywords', () => {
    const result = compareText(source, 'Photosynthesis makes chemical energy from light.');
    expect(result.missingKeywords.length).toBeGreaterThan(0);
    expect(result.matchedKeywords).toContain('photosynthesis');
  });

  it('works for Persian material', () => {
    const persianSource =
      'فتوسنتز انرژی نور را به انرژی شیمیایی تبدیل می‌کند. کلروفیل نور آبی و قرمز را جذب می‌کند.';
    const result = compareText(persianSource, 'فتوسنتز انرژی نور را به انرژی شیمیایی تبدیل می‌کند.');
    expect(result.score).toBeGreaterThan(40);
    expect(result.note).toContain('شباهت');
  });

  it('flags source sentences with little overlap', () => {
    const result = compareText(source, 'Photosynthesis converts light energy into chemical energy.');
    const weakest = result.sentenceScores[result.sentenceScores.length - 1];
    expect(weakest.score).toBeLessThan(50);
  });
});

describe('splitMaterialIntoSections', () => {
  it('splits material on headings', () => {
    const sections = splitMaterialIntoSections(
      ['# Cells', 'Cells are the basic unit of life. '.repeat(20), '## Membranes', 'Membranes control transport. '.repeat(20)].join('\n'),
      400,
    );
    expect(sections.length).toBeGreaterThan(1);
    expect(sections[0].text.length).toBeGreaterThan(0);
  });
});
