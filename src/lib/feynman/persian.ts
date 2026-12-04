/**
 * Text preparation for the Feynman mode.
 *
 * Everything here is deterministic and local. Persian/Arabic script needs
 * explicit normalisation (Arabic vs Persian letters, ZWNJ, diacritics,
 * Persian digits) before any comparison is meaningful.
 */

const ARABIC_TO_PERSIAN: Record<string, string> = {
  '\u064A': '\u06CC', // ي -> ی
  '\u0649': '\u06CC', // ى -> ی
  '\u0643': '\u06A9', // ك -> ک
  '\u0629': '\u0647', // ة -> ه
  '\u06C0': '\u0647', // ۀ -> ه
  '\u0623': '\u0627',
  '\u0625': '\u0627',
  '\u0622': '\u0627',
  '\u0671': '\u0627',
  '\u0624': '\u0648',
  '\u06C1': '\u0647',
  '\u06D2': '\u06CC',
};

const PERSIAN_DIGITS = '\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9';
const ARABIC_DIGITS = '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669';

/** Normalise a string for comparison (not for display). */
export const normalizeText = (input: string): string => {
  if (!input) return '';
  let text = input.normalize('NFKC');
  // Persian and Arabic digits -> ASCII digits
  text = text.replace(/[\u06F0-\u06F9]/g, (ch) => String(PERSIAN_DIGITS.indexOf(ch)));
  text = text.replace(/[\u0660-\u0669]/g, (ch) => String(ARABIC_DIGITS.indexOf(ch)));
  // Letter forms
  text = text.replace(/[\u064A\u0649\u0643\u0629\u06C0\u0623\u0625\u0622\u0671\u0624\u06C1\u06D2]/g, (ch) => {
    return ARABIC_TO_PERSIAN[ch] ?? ch;
  });
  // Zero-width non-joiner and other invisible separators behave like spaces
  text = text.replace(/[\u200B-\u200F\u202A-\u202E\u2060]/g, ' ');
  // Arabic diacritics, Quranic marks, tatweel
  text = text.replace(/[\u064B-\u065F\u0610-\u061A\u06D6-\u06ED\u0640]/g, '');
  // Normalise apostrophes and dashes
  text = text.replace(/[\u2018\u2019\u201B\u02BC]/g, "'").replace(/[\u2013\u2014]/g, '-');
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
};

const STOPWORDS = new Set<string>([
  // English
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'than', 'that', 'this', 'these', 'those',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am', 'do', 'does', 'did', 'doing', 'have',
  'has', 'had', 'of', 'in', 'on', 'at', 'to', 'for', 'from', 'by', 'with', 'as', 'about', 'into',
  'it', 'its', 'they', 'them', 'their', 'we', 'our', 'you', 'your', 'he', 'she', 'his', 'her',
  'i', 'me', 'my', 'not', 'no', 'so', 'such', 'can', 'could', 'should', 'would', 'will', 'may',
  'might', 'must', 'there', 'here', 'which', 'who', 'whom', 'what', 'when', 'where', 'why', 'how',
  'also', 'very', 'more', 'most', 'some', 'any', 'all', 'each', 'other', 'both', 'up', 'out',
  // Persian
  'و', 'یا', 'اما', 'اگر', 'که', 'این', 'آن', 'اینها', 'آنها', 'است', 'هست', 'هستند', 'بود',
  'بودند', 'می', 'می‌شود', 'شود', 'شد', 'شدند', 'باشد', 'باشند', 'را', 'به', 'از', 'در', 'با',
  'برای', 'بر', 'تا', 'هم', 'نیز', 'نه', 'خیر', 'چون', 'زیرا', 'پس', 'ما', 'شما', 'او', 'ایشان',
  'من', 'تو', 'خود', 'هر', 'همه', 'بعضی', 'دیگر', 'چند', 'چه', 'کجا', 'کی', 'چگونه', 'چرا',
  'یکی', 'دو', 'بین', 'روی', 'زیر', 'درباره', 'مورد', 'طور', 'قرار', 'دادن', 'کرد', 'کردن',
]);

export const tokenize = (input: string): string[] => {
  const normalized = normalizeText(input);
  if (!normalized) return [];
  const matches = normalized.match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu);
  return matches ? matches.filter((token) => token.length > 0) : [];
};

export const contentTokens = (input: string): string[] =>
  tokenize(input).filter((token) => !STOPWORDS.has(token) && token.length > 1);

export const splitSentences = (input: string): string[] => {
  const cleaned = input.replace(/\r/g, '\n').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const parts = cleaned
    .split(/(?<=[.!?؟。;؛])\s+|\n+/g)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  // Merge tiny fragments so short headings do not dominate the score
  const sentences: string[] = [];
  for (const part of parts) {
    if (part.length < 12 && sentences.length > 0) {
      sentences[sentences.length - 1] = `${sentences[sentences.length - 1]} ${part}`;
    } else {
      sentences.push(part);
    }
  }
  return sentences;
};

export const bigrams = (tokens: string[]): string[] => {
  const out: string[] = [];
  for (let i = 0; i < tokens.length - 1; i += 1) out.push(`${tokens[i]} ${tokens[i + 1]}`);
  return out;
};

export const hasPersian = (input: string): boolean => /[\u0600-\u06FF]/.test(input);
