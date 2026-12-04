/**
 * Deterministic, local text comparison for Feynman mode.
 *
 * This is a *textual similarity and coverage* measure. It does not understand
 * meaning, does not use AI, and never sends text anywhere. The reported score
 * combines four classic lexical techniques:
 *   1. Sentence coverage  — how much of the source's information the answer touches
 *   2. TF-IDF cosine      — overall vocabulary similarity weighted by importance
 *   3. Keyword coverage   — whether the source's key terms appear in the answer
 *   4. Bigram Dice        — word-order-aware similarity
 */

import type { FeynmanResult } from '../types';
import { bigrams, contentTokens, hasPersian, normalizeText, splitSentences, tokenize } from './persian';

const termFrequency = (tokens: string[]): Map<string, number> => {
  const map = new Map<string, number>();
  for (const token of tokens) map.set(token, (map.get(token) ?? 0) + 1);
  return map;
};

const tfIdfCosine = (sourceTokens: string[], answerTokens: string[]): number => {
  if (sourceTokens.length === 0 || answerTokens.length === 0) return 0;
  const sourceTf = termFrequency(sourceTokens);
  const answerTf = termFrequency(answerTokens);
  const vocabulary = new Set([...sourceTf.keys(), ...answerTf.keys()]);
  // Two-document IDF with smoothing keeps common words from dominating.
  const idf = (term: string) => {
    let docs = 0;
    if (sourceTf.has(term)) docs += 1;
    if (answerTf.has(term)) docs += 1;
    return Math.log(1 + 2 / docs);
  };
  let dot = 0;
  let sourceNorm = 0;
  let answerNorm = 0;
  for (const term of vocabulary) {
    const s = (sourceTf.get(term) ?? 0) * idf(term);
    const a = (answerTf.get(term) ?? 0) * idf(term);
    dot += s * a;
    sourceNorm += s * s;
    answerNorm += a * a;
  }
  if (sourceNorm === 0 || answerNorm === 0) return 0;
  return dot / (Math.sqrt(sourceNorm) * Math.sqrt(answerNorm));
};

const dice = (a: string[], b: string[]): number => {
  if (a.length === 0 || b.length === 0) return 0;
  const counts = new Map<string, number>();
  for (const item of a) counts.set(item, (counts.get(item) ?? 0) + 1);
  let overlap = 0;
  for (const item of b) {
    const count = counts.get(item) ?? 0;
    if (count > 0) {
      overlap += 1;
      counts.set(item, count - 1);
    }
  }
  return (2 * overlap) / (a.length + b.length);
};

/** Fraction of a token set that appears in another token set. */
const containment = (needle: string[], haystack: Set<string>): number => {
  if (needle.length === 0) return 1;
  const unique = new Set(needle);
  let hits = 0;
  for (const token of unique) if (haystack.has(token)) hits += 1;
  return hits / unique.size;
};

const KEYWORD_LIMIT = 24;

const extractKeywords = (sourceTokens: string[]): string[] => {
  const tf = termFrequency(sourceTokens);
  const scored = [...tf.entries()].map(([term, count]) => ({
    term,
    // frequent, longer terms are more likely to be subject vocabulary
    score: count * Math.min(term.length, 12),
  }));
  scored.sort((a, b) => b.score - a.score || a.term.localeCompare(b.term));
  const limit = Math.min(KEYWORD_LIMIT, scored.length);
  return scored.slice(0, limit).map((entry) => entry.term);
};

export interface CompareOptions {
  /** labels the score in the UI, e.g. "textual coverage" */
  target?: number;
}

export const compareText = (
  source: string,
  answer: string,
  options: CompareOptions = {},
): FeynmanResult => {
  const persian = hasPersian(source) || hasPersian(answer);
  const sourceTokens = contentTokens(source);
  const answerTokens = contentTokens(answer);
  const answerSet = new Set(answerTokens);
  const answerNormalized = normalizeText(answer);

  // 1. Sentence coverage — weight each source sentence by its information content.
  const sentences = splitSentences(source);
  const sentenceScores = sentences.map((sentence) => {
    const tokens = contentTokens(sentence);
    const answerBigrams = new Set(bigrams(tokenize(answer)));
    const lexical = containment(tokens, answerSet);
    const phrase = containment(bigrams(tokenize(sentence)), answerBigrams);
    const normalizedSentence = normalizeText(sentence);
    const verbatim =
      normalizedSentence.length > 18 && answerNormalized.includes(normalizedSentence) ? 1 : 0;
    return {
      text: sentence,
      score: Math.max(verbatim, 0.7 * lexical + 0.3 * phrase),
      weight: Math.max(tokens.length, 3),
    };
  });
  const totalWeight = sentenceScores.reduce((sum, item) => sum + item.weight, 0);
  const coverage =
    totalWeight > 0
      ? sentenceScores.reduce((sum, item) => sum + item.score * item.weight, 0) / totalWeight
      : 0;

  // 2. TF-IDF cosine
  const similarity = tfIdfCosine(sourceTokens, answerTokens);

  // 3. Keyword coverage
  const keywords = extractKeywords(sourceTokens);
  const matchedKeywords = keywords.filter((keyword) => answerSet.has(keyword));
  const missingKeywords = keywords.filter((keyword) => !answerSet.has(keyword));
  const keywordCoverage = keywords.length > 0 ? matchedKeywords.length / keywords.length : 0;

  // 4. Bigram dice
  const bigramDice = dice(bigrams(tokenize(source)), bigrams(tokenize(answer)));

  // Empty answers must score zero, not "nothing missing".
  const empty = answerTokens.length === 0;
  const score = empty
    ? 0
    : Math.round(
        Math.min(1, 0.4 * coverage + 0.3 * similarity + 0.2 * keywordCoverage + 0.1 * bigramDice) *
          100,
      );

  const note = persian
    ? 'این عدد فقط شباهت واژگانی و پوشش متنی را می‌سنجد؛ Hafez معنای پاسخ شما را درک نمی‌کند.'
    : 'This score measures lexical overlap and textual coverage only. Hafez does not understand the meaning of your answer.';

  const sortedSentences = [...sentenceScores].sort((a, b) => b.score - a.score);

  return {
    score,
    similarity: Math.round(similarity * 100),
    coverage: Math.round(coverage * 100),
    keywordCoverage: Math.round(keywordCoverage * 100),
    bigramDice: Math.round(bigramDice * 100),
    matchedKeywords,
    missingKeywords,
    sentenceScores: sortedSentences.map(({ text, score: sentenceScore }) => ({
      text,
      score: Math.round(sentenceScore * 100),
    })),
    note: options.target !== undefined ? `${note}` : note,
  };
};

/** Sections split for long material: headings or ~900 character windows. */
export const splitMaterialIntoSections = (text: string, maxChars = 1400): { title: string; text: string }[] => {
  const trimmed = text.replace(/\r/g, '').trim();
  if (!trimmed) return [];
  const lines = trimmed.split('\n');
  const sections: { title: string; text: string }[] = [];
  let currentTitle = '';
  let buffer: string[] = [];

  const flush = () => {
    const body = buffer.join('\n').trim();
    if (body) sections.push({ title: currentTitle || `Section ${sections.length + 1}`, text: body });
    buffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const headingLike = /^(#{1,3}\s+.+|[A-Z][^.!?]{2,60}|\d+(\.\d+)*\s+[^\n]{2,60})$/.test(line);
    const currentLength = buffer.join('\n').length;
    if (headingLike && currentLength > maxChars * 0.5) {
      flush();
      currentTitle = line.replace(/^#{1,3}\s+/, '');
      continue;
    }
    if (buffer.length === 0 && headingLike && line.length < 70) {
      currentTitle = line.replace(/^#{1,3}\s+/, '');
      continue;
    }
    if (currentLength > maxChars) flush();
    buffer.push(rawLine);
  }
  flush();

  if (sections.length <= 1 && trimmed.length > maxChars) {
    // No headings and one very long paragraph: split on sentence boundaries.
    const sentences = splitSentences(trimmed);
    const chunks: { title: string; text: string }[] = [];
    let chunk = '';
    sentences.forEach((sentence, index) => {
      if (chunk.length + sentence.length > maxChars && chunk) {
        chunks.push({ title: `Part ${chunks.length + 1}`, text: chunk.trim() });
        chunk = '';
      }
      chunk += `${sentence} `;
      if (index === sentences.length - 1) {
        chunks.push({ title: `Part ${chunks.length + 1}`, text: chunk.trim() });
      }
    });
    return chunks;
  }

  return sections;
};
