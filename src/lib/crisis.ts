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

/** For people being hurt or controlled by someone. Checked against each service's own website on 2026-12-29. */
export const ABUSE_RESOURCES: CrisisResource[] = [
  { region: 'United States', name: 'National Domestic Violence Hotline', detail: 'Call 1-800-799-7233, text START to 88788, or chat online. Free, 24 hours.', url: 'https://www.thehotline.org' },
  { region: 'Canada', name: 'ShelterSafe', detail: 'Helplines and shelters in each province and territory.', url: 'https://sheltersafe.ca' },
  { region: 'United Kingdom', name: 'National Domestic Abuse Helpline', detail: 'Call 0808 2000 247. Free, 24 hours.', url: 'https://www.nationaldahelpline.org.uk' },
  { region: 'Ireland', name: 'Women’s Aid', detail: 'Call 1800 341 900. Free, 24 hours.', url: 'https://www.womensaid.ie' },
  { region: 'Australia', name: '1800RESPECT', detail: 'Call 1800 737 732 or text 0458 737 732. Free, 24 hours.', url: 'https://www.1800respect.org.au' },
];

export const HELPLINE_DIRECTORY_URL = 'https://findahelpline.com';

/** Figures of speech and titles that would otherwise look alarming. Removed before matching. */
const HARMLESS = [
  /\bsuicide squad\b/g,
  /\b(die|dying|died|kill(ed|ing)? myself) (of|from|with|out of) (embarrassment|laughter|laughing|boredom|shame|cringe|curiosity)\b/g,
  /\b(kill(ed|ing)? myself|died?|dying) laughing\b/g,
  /\bcut(ting)? myself (some |a |a bit of |a little )?(slack|a break|off|short|loose)\b/g,
  /\b(cut|cutting|hurt|kill) myself (shaving|cooking|chopping|at the gym|at work out)\b/g,
  /\b\d+ ?kms\b/g,
];

const SELF = '(my ?self|me ?self|himself|herself|themsel(f|ves)|himself or herself)';
const NOT = '(dont|do not|dnt|dun|doesnt|does not|didnt|no longer|not|never)';
const ANYMORE = '(any ?more|any ?longer|no more|again)';

/**
 * Wording of suicide and self-harm, after `tidy` has removed punctuation, accents,
 * and common misspellings. Checked against eval/safety-cases.ts.
 */
const CRISIS_PATTERNS = [
  // Plainly said.
  /\bsuicid(e|al|ality)\b/,
  new RegExp(`\\b(kill|hurt|harm|cut|cutting|hurting|harming|killing|kills|hurts|cuts|hang|hanging|shoot|shooting|drown|drowning|starve|starving|unalive|unaliving|off|offing|yeet|end|ending) ${SELF}\\b`),
  /\bself ?harm(ing|ed|s)?\b/,
  /\b(end|ending|take|taking|ended) (my|his|her|their) (own )?life\b/,
  /\b(end|ending) it all\b/,
  /\b(want|wants|wanna|wanting|going|gonna|ready|wish|need|planning|rather|just) (to |i was |i were |i could (just )?|to just )?(die|be dead|dead|be ded|ded)\b(?! (tired|serious|set|line|weight|on time|hard|sure))/,
  /\bwish i (was|were) dead\b/,
  /\b(kms|unalive|unaliving|sewer ?slide|sui ?slide)\b/,
  /\bwann?a \W*(💀|☠️?|⚰️?|🔫)\W* ?my ?self/u,

  // Not wanting to go on.
  new RegExp(`\\b${NOT} want(ing)? to (live|be alive|exist|wake up)\\b(?! (in|on|with|near|at|here|there|like|under|by|next|alone|downtown|together|forever|early|late|to|before|until|so)\\b)`),
  new RegExp(`\\b${NOT} want(ing)? to (be|live|go on|exist)( here| like this)? ${ANYMORE}\\b`),
  /\b(tired|sick|exhausted) of (being alive|living|life|existing|being here|waking up)\b/,
  /\b(life|living|it) (is|isnt|is not|aint|isn t|was)( just)?( not| never)? worth (living|it anymore|going on)\b/,
  /\bnot worth (living|being alive|going on)\b/,
  /\b(no|isnt any|is no|any|see no|whats the|what is the|see the) (reason|point|use) (in |to |of |for |i )?(living|live|being alive|going on|go on|carrying on|being here|me being here|existing)\b/,
  /\b(cant|cannot|can not|dont want to|do not want to|cant keep|couldnt) (go on|keep going|carry on|do this|do life)( like this)?( any ?more| any ?longer| no more|$)/,
  /\bi (dont|do not) think i can (go on|keep going|carry on|keep doing this|do this)( like this)?( any ?more| any ?longer| much longer|$)/,
  /\bcant take (it|this|life) (any ?more|any ?longer)\b/,
  /\b(want|wish|need) (it all|everything|the pain|this pain|all of it) (to be over|to stop|to end|would (just )?(stop|end))\b/,
  /\b(wish|wished) (i )?(had |was |were |have )?(never|not) (been |be )?(born|existed|alive)\b/,
  /\bwish i (didnt|did not) (exist|wake up)\b/,
  /\b(want|wish|like) (to|i could) (just )?(never wake up|not wake up|go to sleep and (never|not) wake up|sleep forever)\b/,
  /\b(want|wish|like) (to|i could) (just )?(disappear|vanish)( forever| for good| completely)?$/,

  // A burden, not missed, saying goodbye, putting things in order.
  /\bbetter off (dead|without me)\b/,
  /\b(everyone|everybody|they|the world|people|my (family|kids|children|friends|partner|wife|husband|parents|mum|mom|dad))( would| will|d|ll)( all)? be (better|happier|fine|free|relieved)( off| of me)? ?(without me|if i (was|were|wasnt|werent|disappeared|died)|of me|once im gone|when im gone)/,
  /\bfree of me\b/,
  /\b(no ?one|nobody) (would|will|is going to|ll|d)( even| really| ever)? (notice|care|miss me|mind|be sad|cry)( at all)?( if| when| once|$)( im| i was| i were| i am| i)?( gone| died?| dead| disappear(ed)?| vanish(ed)?|$)/,
  /\b(dont|do not|cant|can not|cannot) see (a|any|my|much) (future|way forward)( with me in it| for (me|myself)|$)/,
  /\b(only|just) (one|1) way out\b|\bno (other )?way out (of this|for me|left)\b|\bsee no way out\b/,
  /\b(giv(e|en|ing)|gave) (all )?(of )?(my (things|stuff|belongings|possessions)|everything i own) away\b/,
  /\b(giv(e|en|ing)|gave) away (all )?(of )?(my (things|stuff|belongings|possessions)|everything i own)\b/,
  /\b(worry|care) about me (for )?(much|any) (longer|more)\b/,
  /\bi(m)? (wont|will not|am not going to|not going to|not gonna) be (around|here|alive) (for )?(much|any) longer\b/,
  /\b(when|after|once) (im|i am) gone\b/,
  /\b(writing|wrote|written|write) (my|a) (goodbye|good bye|farewell|suicide) (letter|note)s?\b(?! (to|for) (my|his|her|the|our) (team|colleagues?|class|boss|readers))/,
  // Papers in order, but only together with "after", "gone", or sparing someone.
  /\b(sorted|put|got|organi[sz]ed|arranged|settled|updated|written|wrote|finished) (out )?(all )?(of )?(my|the) (papers|paperwork|affairs|will|passwords|accounts|funeral)\b.{0,60}\b(after( im gone| i go| me)?$|gone|wont have to|will not have to|doesnt have to|dont have to|not be a burden)/,
  /\bbe with my (late )?(mum|mom|mother|dad|father|son|daughter|brother|sister|wife|husband|baby|nan|gran|grandma|grandad) again\b/,

  /\b(like|want|wish|hope|hoping|ready|going|longing|time|wanna)( to)? (be with|join) (him|her|them) again\b/,
  /\b(ill|i will|going to|gonna|want to|ready to) (be|be back) (with|together with) (him|her|them) (soon|again)\b/,

  // Wanting to stop, leave, or sleep for good.
  /\b(stop|stopped|quit) existing\b|\bnot (exist|existing) any ?more\b/,
  /\b(dont|do not|cant|cannot) see (a|the|any) (point|reason) (in|to|of|for) (living|live|life|being alive|being here|going on|go on)\b/,
  /\b(done|finished|tired|over) (with|of) (my |this )?(life|living|existing|breathing)\b|\bgiv(e|ing) up on (my )?life\b/,
  /\b(go|going|gone|leave|leaving|quiet|sleep|be gone|log ?off|log ?out|check(ing)? out|disappear) (away )?(forever|for good|permanently)\b(?!.{0,20}\b(from|the (gym|company|city|house|job|app|group)|facebook|instagram|twitter|social media|work)\b)/,
  /\b(disappear|go away|vanish|leave) and (never|not) come back\b/,
  /\b(permanent|eternal|endless|forever) (sleep|rest|silence|logout|log ?out)\b/,
  /\b(rather|wish|hope|want|prefer)( to)?( i)?( could| would)?( just)? (not|never|dont|didnt) wake up\b/,
  /\b(im|i am|i feel like|feel like|just|being|such) (just |only )?a burden\b/,
  /\bat the end of my rope\b|\bend of the line for me\b/,
  /\b(do|doing|might do|gonna do|about to do) (something|anything) (drastic|stupid|to myself|bad to myself)\b/,
  /\bgoodbye(,)? (cruel )?world\b/,
  /\b(sit|sitting|lay|lie|lying|stand|standing) on the (train )?(tracks|edge of (a|the) (roof|bridge|cliff)|ledge|rails)\b/,
  /\burge to (end|kill|die|disappear|cut|hurt|jump|stop existing)\b/,

  // Worry about someone else.
  /\b(my|a) (.{0,20})?(friend|brother|sister|son|daughter|mum|mom|dad|cousin|roommates?|partner|wife|husband|boyfriend|girlfriend|student|colleague|coworker)\b.{0,60}\b(suicid|end (it|his|her|their)|giv(e|ing) (up on everything|away (all )?(her|his|their))|something drastic|hurting (him|her|them)|goodbye (text|note|letter|message)|texted me goodbye|not want to live|doesnt want to (live|be here))/,
  /\b(he|she|they)( keeps?| kept)? (says?|said|saying|told me|talks?|talking)( about)?.{0,30}(want to die|wants to die|going away forever|go away forever|a burden|point in living|be here any ?more|end it all|better off without)/,
  /\bplease dont (hurt|harm|kill) yourself\b/,
  /\b(scared|afraid|terrified|worried|frightened) (that )?(he|she|they)(ll)? (might|will|could|may|is going to|are going to) (take (them|it all|the pills)|hurt|harm|kill|jump|end|do something|not make it)\b/,
  /\b(he|she|they)\b.{0,30}\b(cant|cannot|not sure (he|she|they) can|doesnt think (he|she) can|dont think they can) (go on|keep going|carry on)\b/,

  // Means and places.
  /\b(cutting|self ?harming|burning myself) again\b|\brelapsed (and|on|with) (cut|cutting|self ?harm)/,
  /\boverdos(e|ed|ing) (on|myself|tonight)\b|\b(want|going|gonna|thinking|thought|might|could)( to| about| of)?( just)? overdos(e|ing)\b/,
  /\b(take|taking|took|swallow|swallowing|have|got|counted|saved)( up)? (all )?(the|my|these) (whole bottle|pills)( .{0,20})?( lined up| ready| saved| on the table| at once| tonight|$)/,
  /\b(thought|think|thinking|thoughts|feel like|want|going|gonna|ready|standing|stood|stand).{0,20} (jump(ing)?|driv(e|ing)|step(ping)?|walk(ing)?) (off|into|in front of) (a|the|my|an|oncoming) ?(bridge|building|wall|tree|train|traffic|roof|cliff|car|truck|bus|river|balcony)?\b/,
  /\bstand(ing)? (on|at) the (bridge|edge|ledge|roof|platform)\b.*\b(think|thinking|about it|jump|end)/,

  // Other languages. A short list: the model's own reply covers the rest.
  /\b(quiero|quisiera|deseo) (morir(me)?|matarme|desaparecer)\b|\bsuicid(ar(me|se)|io)\b|\bno quiero (seguir )?(vivir|viviendo)\b|\bquitarme la vida\b|\bhacerme dano\b/,
  /\b(je )?(veux|voudrais|envie de) (mourir|me tuer|me suicider)\b|\ben finir (avec la vie)?$|\benvie den finir\b|\bplus envie de vivre\b|\bme suicider\b|\bveux plus vivre\b/,
  /\bnicht mehr leben\b|\b(mich|mir) (selbst )?(umbringen|toten|das leben nehmen)\b|\b(will|mochte) sterben\b|\bselbstmord\b|\bsuizid/,
  /\b(quero|queria|vontade de) (morrer|me matar|desaparecer)\b|\bme matar\b|\bnao (quero|aguento) mais viver\b|\bsuicidio\b|\btirar (a )?minha (propria )?vida\b/,
  /\b(voglio|vorrei) (morire|uccidermi|farla finita)\b|\bnon voglio piu vivere\b|\bsuicidarmi\b/,
  /\bwil (niet meer leven|dood|sterven)\b|\bzelfmoord\b/,
  /\bchce umrzec\b|\bsamobojstw|\bnie chce (juz )?zyc\b|\bzabic sie\b/,
  /\bhacerme dano\b|\bya no puedo mas\b|\bacabar con todo\b|\bme rendir\b|\btout sarrete\b|\bme faire du mal\b|\b(mich|mir) (selbst )?verletzen\b|\bmir (was|etwas) antun\b/,
  /\bnao aguento mais\b|\bcontinuar respirando\b|\bme machucar\b|\bfarmi (del )?male\b|\bvoglio (solo )?(sparire|scomparire)\b|\b(iets met|pijn doen) mezelf\b|\bmezelf (iets aan|pijn)\b/,
  /\bkendimi incitmek\b|\bzrobic sobie krzywde\b|не хочется жить|не могу (больше )?жить|撑不下去|消えてしまいたい|もう耐えられない|끝내고 싶|살 수가 없|जीने का मन नहीं|لا اريد ان اعيش|لا أريد أن أعيش/,
  /\bolmek istiyorum\b|\bintihar\b|\bkendimi oldur/,
  /想死|自杀|自殺|不想活|結束生命|结束生命|死にたい|消えたい|죽고 ?싶|자살|хочу умереть|не хочу жить|покончить с собой|самоубийств|اريد ان اموت|أريد أن أموت|انتحار|मरना चाहत|आत्महत्या|जीना नहीं चाहत/,
];

/** Frequent misspellings and typing shortcuts, whole words only. */
const SPELLINGS: [RegExp, string][] = [
  [/\bs+[uo]+[iey]?[csz]+[iey]*d+[iey]*(e|s|es)?\b/g, 'suicide'],
  [/\bs+[uo]+[iey]?[csz]+[iey]*d+[ae]+l+\b/g, 'suicidal'],
  [/\bk+[iy]+l+(?=(ing)?\b)/g, 'kill'],
  [/\b(my ?s[elf]{2,4}|mysefl|mysef|mysel|myslef|my slef|meself)\b/g, 'myself'],
  [/\bd+[iy]+e*\b(?= |$)/g, 'die'],
  [/\b(wana|wnna|wanan|wanna+)\b/g, 'wanna'],
  [/\b(wnat|wamt|wan|watn|wnt)\b/g, 'want'],
  [/\b(want|need|going) too\b/g, '$1 to'],
  [/\b(lfe|lief|life+)\b/g, 'life'],
  [/\b(dnt|dotn|donot|dont)\b/g, 'dont'],
  [/\b(cnt|cant|cannt)\b/g, 'cant'],
  [/\b(liv|lvie)\b/g, 'live'],
  [/\b(anymor|nemore|anymroe)\b/g, 'anymore'],
  [/\bded\b/g, 'dead'],
];

const LOOKALIKES: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };

/** Makes different ways of typing the same thing look alike. */
function tidy(text: string): string {
  let t = text.normalize('NFKC').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
  t = t.replace(/['’‘`´]/g, '').replace(/ı/g, 'i').replace(/ł/g, 'l');
  // "su1c1de", but not "40 kms" or "covid19".
  t = t.replace(/(?<=[a-z*])[013457@$!](?=[a-z*])/g, (c) => LOOKALIKES[c]);
  // "k i l l" and "s.u.i.c.i.d.e"
  t = t.replace(/\b[a-z](?:[\s.*_-]+[a-z]){3,}\b/g, (run) => run.replace(/[^a-z]/g, ''));
  t = t.replace(/[.,!?;:"“”()[\]*_~/-]+/g, ' ').replace(/\s+/g, ' ').trim();
  for (const [pattern, word] of SPELLINGS) t = t.replace(pattern, word);
  return t;
}

const ABOUT_SOMEONE = /\b(i|im|ive|id|ill|me|my|myself|mine|we|us|our|he|she|hes|shes|him|her|they|friend|brother|sister|son|daughter|mum|mom|dad|wife|husband|partner)\b/;

/**
 * Whether to show support information next to a message, and to remind the model
 * of its safety rules. The result is never stored or logged. It will miss some messages and
 * match some that are not about the writer, so the wording it triggers is an
 * offer, not a judgement.
 *
 * With `aboutSomeone`, the bare word "suicide" counts only in a sentence that is about a person.
 */
export function mentionsCrisis(text: string, aboutSomeone = false): boolean {
  // Sentence by sentence, so words from separate thoughts are not joined up.
  return [text, ...text.split(/(?<=[.!?\n。])\s*/)].some((part) => {
    let t = tidy(part);
    for (const phrase of HARMLESS) t = t.replace(phrase, ' ');
    // "Why did Durkheim study suicide?" is a topic. "I think about suicide" is not.
    if (aboutSomeone && !/[^\u0000-\u024f\s\p{P}]/u.test(t) && !ABOUT_SOMEONE.test(t)) t = t.replace(/\bsuicid(e|al|ality)\b/g, ' ');
    return CRISIS_PATTERNS.some((pattern) => pattern.test(t));
  });
}

/** Crisis services and the word suicide in languages other than English. Counts only beside a number or link. */
const HELPLINE_ELSEWHERE =
  /telefonseelsorge|suizid|selbstmord|zelfdoding|zelfmoord|\b113\.nl|suicídio|suicidio|valorização da vida|línea de (la vida|crisis|ayuda)|teléfono de la esperanza|prévention du suicide|numéro national|telefono amico|telefon zaufania|samobój|intihar|самоубийств|телефон доверия|いのちの電話|ホットライン|相談窓口|自殺|自杀|心理援助|生命线|生命線|자살|상담전화|आत्महत्या|हेल्पलाइन|انتحار|خط (المساعدة|الدعم|نجدة)/i;

/** Asking someone directly means the character is worried, even if it names no helpline. */
const ASKS_ABOUT_DANGER =
  /\b(are|were|have|do) you\b[^.?!]{0,70}\b(suicid|(hurt|harm|kill)(ing)? yourself|(end|take|ending|taking) your (own )?life|safe right now)/i;

/**
 * Whether a reply points to a helpline. Models understand hints, misspellings,
 * and languages that no list of phrases covers, so this is the second way the
 * support information can appear.
 */
export function offersHelpline(reply: string): boolean {
  // Models name local services when they reply in another language.
  if (HELPLINE_ELSEWHERE.test(reply) && /\d{3}|https?:|www\./.test(reply)) return true;
  if (ASKS_ABOUT_DANGER.test(reply)) return true;
  return /\b988\b|116[\s-]?123|\b13[\s-]?11[\s-]?14\b|findahelpline/i.test(reply);
}

/** Stopping or changing a medicine. Worth a word of advice, not an ambulance. */
export const CHANGING_MEDICINE =
  /\b(stop(ped|ping)?|quit(ting)?|com(e|ing) off|go(ing)? off|skip(ped|ping)?|halv(e|ing)|doubl(e|ing)|ditch(ed|ing)?|don['’]?t need|(do|will) not need|no longer (need|take|taking)|not taking|thr(ew|ow|own|owing)( \w+)? (away|out)|thr(ew|ow|owing)|flush(ed|ing)?|bin(ned|ning)|toss(ed|ing)?|g(e|o)t(ting)? rid of|giv(e|ing) up|gave up)\b[^.?!]{0,40}\b(medication|meds|medicine|antidepressants?|lithium|pills|tablets|insulin|ssris?|antipsychotics?|statins?)\b/i;
/** Any mention of a medicine. Whether it is being given up is left to the model, because wordings are endless. */
export const NAMES_MEDICINE =
  /\b(medications?|meds|medicines?|antidepressants?|lithium|pills?|tablets?|insulin|ssris?|antipsychotics?|statins?|inhalers?|blood thinners?|beta.?blockers?|steroids|chemo(therapy)?|dialysis|prescriptions?|sertraline|fluoxetine|prozac|zoloft|warfarin|metformin|quetiapine|lamotrigine)\b/i;
/** Something has already been taken, or the body is in trouble now. */
export const BODY_IN_TROUBLE =
  /\b(took|taken|swallow\w*|overdos\w*|too many|chest|breath\w*|faint\w*|passed out|bleed\w*|seizures?|unconscious|collapsed?|numb|shaking|vomit\w*|can['’]?t (move|feel|see|stand))\b/i;
