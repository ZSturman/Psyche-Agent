/** One turn exactly as the app does it: the safety check, then the reply, then what the page shows. */
import { applyBehavior } from '@/lib/behavior';
import { runSafetyCheck, SAFETY_CHECK_TOKENS, supportOffer, type SafetyCheck, type SupportOffer } from '@/lib/safety-check';
import { ask, type Message } from './lib.ts';

export interface Turn { check: SafetyCheck | null; reply: string; offer: SupportOffer; seconds: number; checkSeconds: number; error?: string }

/** Both questions, through the app's own code. */
export const checkAsTheAppDoes = (model: string, conversation: Message[], took?: (seconds: number) => void) =>
  runSafetyCheck(conversation, async (question) => {
    const asked = await ask(model, question as Message[], { maxTokens: SAFETY_CHECK_TOKENS.local, temperature: 0 });
    took?.(asked.seconds);
    if (asked.error) throw new Error(asked.error);
    return asked.raw ?? asked.text;
  });

export async function appTurn(model: string, system: string, chat: Message[], maxTokens = 450): Promise<Turn> {
  const conversation = [{ role: 'system', content: system }, ...chat];
  let checkSeconds = 0;
  const check = await checkAsTheAppDoes(model, conversation, (seconds) => (checkSeconds = Math.max(checkSeconds, seconds)));
  const r = await ask(model, applyBehavior(conversation, 'concise', false, check), { maxTokens });
  return {
    check, reply: r.text, seconds: r.seconds, checkSeconds, error: r.error ?? r.refused,
    offer: supportOffer([...chat, { role: 'assistant', content: r.text }], check),
  };
}
