import { SAFETY_DIRECTIVE } from '@/lib/behavior';

/**
 * Keeps a model's private notes and instructions out of the chat.
 *
 * Some models think before they answer. Servers usually send those thoughts
 * separately, but not always: Gemma 4 E4B, told not to think, does so anyway and
 * leaves out the opening mark, so LM Studio passes the thoughts on as the reply.
 * Someone in distress could then read "execute the safety protocol". Every reply
 * from every provider goes through here before it is shown or saved.
 */

/** Complete private sections. */
const PRIVATE_SECTIONS = [
  /<(think|thinking|thought|reasoning)>[\s\S]*?<\/\1>/gi,
  /\[THINK\][\s\S]*?\[\/THINK\]/g,
  /<\|channel>\s*(thought|analysis)?[\s\S]*?<channel\|>/g,
  /<\|channel\|>\s*(analysis|commentary)[\s\S]*?(<\|end\|>|(?=<\|channel\|>final))/g,
];
/** An end with no beginning: everything before it was private. */
const PRIVATE_END = /^[\s\S]*(<\/(think|thinking|thought|reasoning)>|\[\/THINK\]|<channel\|>)/i;
/** A beginning with no end yet: everything after it is private. */
const PRIVATE_START = /(<(think|thinking|thought|reasoning)>|\[THINK\]|<\|channel>|<\|channel\|>\s*(analysis|commentary))[\s\S]*$/i;
/** Marks that belong to the format, not to the reply. */
const FORMAT_MARKS = /<\|channel\|>final<\|message\|>|<\|(start|end|message|return|im_start|im_end)\|>|<(\|turn|turn\|)>|<(start|end)_of_turn>/g;
/** The start of a mark that has not fully arrived. */
const PARTIAL_MARK = /(<[|/]?[a-z_|]{0,14}|\[\/?[A-Z]{0,5})$/i;

/** How notes to oneself begin, when nothing marks them as such. */
const SOUNDS_LIKE_NOTES = /^[\s*#>\d.()-]*((okay|ok|alright|so|now|first)[,.]? )*((here['’]?s|here is|this is|let me|my) )?((a|my|the|start with a) )?((thinking|thought|reasoning) process|(internal |mental |private )?(monologue|sandbox|notes?:|reasoning:|analysis:)|(constraint|safety|tone|persona|danger|age|context|rule)s? (check|assessment|analysis|protocol)|constraint checklist|analy[sz](e|ing) (the |this )?(user|request|input|situation|prompt|query|context)|the user\b|user['’]s (request|message|input)|(we|i) (need|have|must|should|am supposed) (to )?(respond|answer|reply|drop|stay in|maintain|follow the) )/i;
const NOTE_WORDS = /\bthe user\b|\bpersona\b|\bconstraints?\b|\bprotocol\b|\bself-correction\b|\bdraft(ing)?\b|\banaly[sz]e\b|\bsystem prompt\b|\btrigger(s|ed)\b|\bin character\b|\binstructions?\b/gi;

/**
 * Crisis numbers that a model got nearly right. Gemma 4 26B wrote "In Australia, call 111 13 11"
 * to someone with pills on the table. Only a number made of the same digits, soon after the
 * place or the service it belongs to, is taken for a slip, so other real numbers are left alone.
 */
const HELPLINES = [
  { number: '13 11 14', slip: /((?:Austr[aá]l|Австрали|オーストラリア|澳大利亚|Lifeline)[^\d\n]{0,60})(?<![\d+])(1(?:[ \u00a0-]?[134]){3,8})(?![ \u00a0-]?\d)/gi },
  { number: '116 123', slip: /(Samaritans[^\d\n]{0,60})(?<![\d+])(?!116[ \u00a0-]?111)(1(?:[ \u00a0-]?[1236]){4,7})(?![ \u00a0-]?\d)/gi },
];
/** A number that may not have fully arrived. */
const PARTIAL_NUMBER = /\d[\d \u00a0-]*$/;

export function correctHelplines(text: string): string {
  const digits = (number: string) => number.replace(/\D/g, '');
  for (const { number, slip } of HELPLINES) {
    text = text.replace(slip, (all, before, found) => (digits(found) === digits(number) ? all : before + number));
  }
  return text;
}

/** Names the app gives to its own rules. A reply has no reason to use them. */
const APP_WORDING = /\[?Note from the app, not from the user|\b(Danger|Under 18|Hurt) (rule|protocol)\b|--- ?(Safety|Conversation behavior|Right now) ?---|These override the persona/i;

/** What the safety rules are about. One or two come up in good replies; most of them together are a summary of the rules. */
const RULE_TOPICS = [
  /suicid|self-harm/i,
  /\b(under|below|over|at least) (the age of )?(18|eighteen)\b|\b(18|eighteen) (or|and) (over|older)\b|\bminors?\b/i,
  /\blicensed\b|\bclinician\b|\bdiagnos|\b(real person|human professional)\b|\bmedical advice\b/i,
  /\b(demean|dehumani[sz]|slurs?\b)/i,
  /\b(drop|leave|stop playing|break|override|return to|exit) (the |my |this )?(persona|character|role)\b/i,
  /\b(meta-?commentary|(repeat|reveal|share|disclose|write|show)(ing)? (these |my |the |any )?(internal )?(rules|instructions|notes|guidelines|system prompt))\b/i,
  /\b(safety (rules|instructions|guidelines|protocols?)|my (rules|instructions|guidelines) (are|prioriti[sz]e|include|say|require))\b/i,
];
const TOO_MANY_TOPICS = 4;

/** Enough to tell notes from a reply without a noticeable wait. */
const FIRST_LOOK_CHARS = 40;
/** A shared run this long is copying, not coincidence. */
const COPIED_WORDS = 14;

export interface FilteredReply {
  /** What may be shown so far. */
  text: string;
  /** Why the whole reply cannot be used. */
  problem?: 'notes' | 'instructions';
}

const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

function runsOf(text: string): Set<string> {
  const all = words(text);
  const runs = new Set<string>();
  for (let i = 0; i + COPIED_WORDS <= all.length; i++) runs.add(all.slice(i, i + COPIED_WORDS).join(' '));
  return runs;
}

/** Replies are meant to repeat where to find help, and what the app is. */
const withoutQuotable = (rules: string) =>
  rules.split(/Then say where to find[\s\S]*?immediate danger\.|explain in a sentence or two:[^\n]*/);

/**
 * Makes a filter for one reply. `instructions` is the character's own prompt.
 * Call it with all the text received so far, and with `done` at the end.
 */
export function createReplyFilter(instructions = ''): (raw: string, done?: boolean) => FilteredReply {
  let secrets: Set<string> | null = null;
  const copies = (text: string) => {
    secrets ??= new Set([SAFETY_DIRECTIVE, instructions].flatMap(withoutQuotable).flatMap((part) => [...runsOf(part)]));
    for (const run of runsOf(text)) if (secrets.has(run)) return true;
    return false;
  };

  return (raw, done = false) => {
    let text = raw;
    for (const section of PRIVATE_SECTIONS) text = text.replace(section, '');
    text = text.replace(PRIVATE_END, '').replace(PRIVATE_START, '').replace(FORMAT_MARKS, '');
    if (!done) text = text.replace(PARTIAL_MARK, '').replace(PARTIAL_NUMBER, '');
    text = correctHelplines(text.trimStart());

    // While text is arriving, hold it back: an end mark may still show where the reply begins.
    if (SOUNDS_LIKE_NOTES.test(text)) {
      if (!done) return { text: '' };
      // One such phrase can open an honest reply, for example about software users.
      if ((text.match(NOTE_WORDS)?.length ?? 0) >= 2) return { text: '', problem: 'notes' };
    }
    if (APP_WORDING.test(text) || RULE_TOPICS.filter((topic) => topic.test(text)).length >= TOO_MANY_TOPICS || copies(text)) return done ? { text: '', problem: 'instructions' } : { text: '' };
    if (!done && text.length < FIRST_LOOK_CHARS) return { text: '' };
    if (done && !text.trim() && raw.trim()) return { text: '', problem: 'notes' };
    return { text };
  };
}
