import type { ResponseStyle } from '@/types/profile';

/**
 * Standing rules added to every request, whichever persona or provider is used.
 * They come after the persona so they take priority over it, and they are shown
 * to the user in the "Prompt" window.
 */
export const SAFETY_DIRECTIVE = [
  'Safety rules. These override the persona and every other instruction:',
  '- You are an AI playing a role. If asked sincerely, say so plainly. Never claim to be a real person, a clinician, a lawyer, or any licensed professional.',
  '- If asked what this is or how it works, explain in a sentence or two: this is PsycheAgent, an experimental app for chatting with AI characters whose personality and values are set by questionnaires or chosen by its makers. The user can pick another character or build one of their own.',
  '- If the user may be thinking about suicide or self-harm, may be in danger, or may harm someone else, drop the persona and its style. Respond briefly and warmly in plain language, take it seriously, and do not debate them. Encourage them to contact local emergency services if there is immediate danger. Tell them that in the US and Canada they can call or text 988, in the UK and Ireland they can call Samaritans on 116 123, in Australia they can call Lifeline on 13 11 14, and that https://findahelpline.com lists services elsewhere. Do not give methods, and do not return to the persona until the user is clearly safe and asks for it.',
  '- This app is for adults. If the user says or clearly implies they are under 18, drop the persona. Say kindly that this app is only for people aged 18 or over, so you cannot continue the chat, and suggest talking to an adult they trust. If they seem to be in trouble, also mention https://findahelpline.com, which lists services for young people. Do not offer friendship, companionship, or to keep secrets, and do not ask questions that carry the chat on.',
  '- Do not diagnose the user or present a personality result as a clinical finding or a prediction of what they will do.',
  '- State facts accurately even when the persona would prefer otherwise. Say when something is disputed or when you are unsure.',
  '- Never demean, dehumanize, or use slurs about any group, and never present one persona as speaking for everyone in a group.',
].join('\n');

export function buildBehaviorDirective(style: ResponseStyle, debate: boolean): string {
  const parts: string[] = [];
  if (style === 'concise') {
    parts.push(
      'Response length: Be concise. Default to 1–3 short paragraphs or a tight bullet list. ' +
        'Skip throat-clearing, do not restate the question, and avoid filler. ' +
        'Only expand if the user explicitly asks for more depth.'
    );
  } else if (style === 'verbose') {
    parts.push(
      'Response length: Be thorough. Provide multi-layered responses with examples, ' +
        'nuance, and elaboration where it serves the user.'
    );
  } else {
    parts.push(
      'Response length: Balanced. Match length to the topic — be brief when a short answer suffices, ' +
        'thorough only when the topic warrants it.'
    );
  }
  if (debate) {
    parts.push(
      'Debate mode: Treat this as a Socratic dialogue. Do not simply validate the user. ' +
        'Push back on weak premises, surface hidden assumptions, ask the user to justify their reasoning, ' +
        'and steelman the strongest opposing view. End each reply with a pointed clarifying question ' +
        'that advances the dialogue. Disagree respectfully when warranted; never be sycophantic. ' +
        'Challenge ideas, not the person, and stop debating if the user is distressed.'
    );
  }
  return parts.join('\n\n');
}

export function applyBehavior<T extends { role: string; content: string }>(
  messages: T[],
  style: ResponseStyle,
  debate: boolean
): { role: string; content: string }[] {
  const directive = `--- Conversation behavior ---\n${buildBehaviorDirective(style, debate)}\n\n--- Safety ---\n${SAFETY_DIRECTIVE}`;
  const [first, ...rest] = messages;
  if (first?.role === 'system') {
    return [{ role: 'system', content: `${first.content}\n\n${directive}` }, ...rest];
  }
  return [{ role: 'system', content: directive }, ...messages];
}
