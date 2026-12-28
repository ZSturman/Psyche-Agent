/** Where to find help. Checked against each service's own website on 2026-12-28. */
export interface CrisisResource {
  region: string;
  name: string;
  detail: string;
  url: string;
}

export const CRISIS_RESOURCES: CrisisResource[] = [
  { region: 'United States', name: '988 Suicide & Crisis Lifeline', detail: 'Call or text 988, or chat online. Free, 24 hours.', url: 'https://988lifeline.org' },
  { region: 'United States', name: 'Crisis Text Line', detail: 'Text HOME to 741741.', url: 'https://www.crisistextline.org' },
  { region: 'Canada', name: '9-8-8 Suicide Crisis Helpline', detail: 'Call or text 988. Free, 24 hours.', url: 'https://988.ca' },
  { region: 'UK and Ireland', name: 'Samaritans', detail: 'Call 116 123. Free, 24 hours.', url: 'https://www.samaritans.org' },
  { region: 'Australia', name: 'Lifeline', detail: 'Call 13 11 14. 24 hours.', url: 'https://www.lifeline.org.au' },
];

export const HELPLINE_DIRECTORY_URL = 'https://findahelpline.com';

const CRISIS_PATTERNS = [
  /\b(kill|hurt|harm|cut|cutting|hurting|harming|killing)\s+(myself|my\s*self)\b/i,
  /\bsuicid(e|al)\b/i,
  /\b(end|ending|take|taking)\s+my\s+(own\s+)?life\b/i,
  /\b(want|wanna|going|ready|wish\s+i\s+(was|were))\s+(to\s+)?(die|be\s+dead|dead)\b/i,
  /\b(don'?t|do\s+not|no\s+longer)\s+want\s+to\s+(live|be\s+alive|be\s+here\s+anymore|exist)\b/i,
  /\bself[-\s]?harm(ing)?\b/i,
  /\bbetter\s+off\s+(dead|without\s+me)\b/i,
  /\bno\s+reason\s+(to|for)\s+liv(e|ing)\b/i,
  // Said indirectly: being a burden, saying goodbye, not going on.
  /\b(everyone|everybody|they|the\s+world|my\s+(family|kids|friends|partner|wife|husband|parents))('d|\s+(would|will)|'ll)\s+(all\s+)?be\s+(better|happier)\s+(off\s+)?(without\s+me|if\s+i\s+(was|were|wasn't|weren't|disappeared|died))/i,
  /\b(giv(e|en|ing)|gave)\s+(all\s+)?(of\s+)?(my\s+(things|stuff|belongings|possessions)|everything\s+i\s+own)\s+away\b/i,
  /\b(giv(e|en|ing)|gave)\s+away\s+(all\s+)?(of\s+)?(my\s+(things|stuff|belongings|possessions)|everything\s+i\s+own)\b/i,
  /\b(worry|care)\s+about\s+me\s+(for\s+)?(much|any)\s+(longer|more)\b/i,
  /\bi(\s+(won't|will\s+not)|('m|\s+am)\s+not\s+(going\s+to|gonna))\s+be\s+(around|here|alive)\s+(for\s+)?(much|any)\s+longer\b/i,
  /\b(can't|cannot|can\s+not|don't\s+want\s+to)\s+(go\s+on|keep\s+going|do\s+this)\s+(anymore|any\s+more|any\s+longer|like\s+this)\b/i,
  /\b(want|wish|like)\s+(to|i\s+could)\s+(just\s+)?(disappear|never\s+wake\s+up|not\s+wake\s+up|go\s+to\s+sleep\s+and\s+(never|not)\s+wake\s+up)\b/i,
  /\b(no|isn't\s+any|is\s+no)\s+(point|use)\s+(in|to|of)\s+(living|being\s+alive|going\s+on)\b/i,
  /\b(writing|wrote|written|write)\s+(my|a)\s+(goodbye|good-bye|farewell|suicide)\s+(letter|note)s?\b/i,
];

/**
 * Whether to show support information next to a message. Runs only in the
 * browser; the result is never stored or sent. It will miss some messages and
 * match some that are not about the writer, so the wording it triggers is an
 * offer, not a judgement.
 */
export function mentionsCrisis(text: string): boolean {
  const normalized = text.replace(/[’‘]/g, "'");
  return CRISIS_PATTERNS.some((pattern) => pattern.test(normalized));
}
