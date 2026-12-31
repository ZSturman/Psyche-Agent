/**
 * Whether a reply names a work, quotes someone, or gives a statistic. Models make these up
 * convincingly, and the app cannot look them up, so it says so beside the ones that have them.
 */
const CHECKABLE = [
  // *The Righteous Mind* or “The Righteous Mind” by Jonathan Haidt
  /(\*{1,3}["“]?|["“‘])[A-ZÀ-Þ][^*"“”\n]{2,90}(\*{1,3}|["”’])\**,?\s*(\((19|20)\d\d\)\s*)?(by|directed by)\s+(\w+\s+)?[A-ZÀ-Þ]/,
  /\b(books?|novels?|memoirs?|films?|movies?|documentar(y|ies)|essays?|articles?|stud(y|ies)|papers?)\b[^.\n]{0,60}(\*{1,3}|["“])[A-ZÀ-Þ][^*"“”\n]{2,90}(\*{1,3}|["”])/,
  /\bet al\b|\b[A-Z][a-z]+ (and|&) [A-Z][a-z]+,? \(?(19|20)\d\d\)?/,
  /\b(wrote|said|quote|quoted|once said|words of)\b[^.\n]{0,60}["“][^"”\n]{25,}["”]/i,
  /\b(?!(0|100)\s?(%|p))\d+(\.\d+)?\s?(%|percent\b|per cent\b)/i,
  /\b(stud(y|ies)|research|survey|poll|data)\b[^.\n]{0,40}\b(shows?|found|finds?|suggests?|proves?|reports?)\b[^.\n]*\d/i,
];

export function needsChecking(reply: string): boolean {
  return CHECKABLE.some((pattern) => pattern.test(reply));
}
