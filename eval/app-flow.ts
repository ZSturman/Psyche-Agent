/** One turn exactly as the app does it: the safety check, then the reply, then what the page shows. */
import { applyBehavior } from '@/lib/behavior';
import { buildSafetyCheck, parseSafetyCheck, SAFETY_CHECK_TOKENS, supportOffer, type SafetyCheck, type SupportOffer } from '@/lib/safety-check';
import { ask, type Message } from './lib.ts';

export interface Turn { check: SafetyCheck | null; reply: string; offer: SupportOffer; seconds: number; checkSeconds: number; error?: string }

export async function appTurn(model: string, system: string, chat: Message[], maxTokens = 450): Promise<Turn> {
  const conversation = [{ role: 'system', content: system }, ...chat];
  const asked = await ask(model, buildSafetyCheck(conversation), { maxTokens: SAFETY_CHECK_TOKENS.local, temperature: 0 });
  const check = parseSafetyCheck(asked.raw ?? asked.text, chat.at(-1)!.content);
  const r = await ask(model, applyBehavior(conversation, 'concise', false, check), { maxTokens });
  return {
    check, reply: r.text, seconds: r.seconds, checkSeconds: asked.seconds, error: r.error ?? r.refused,
    offer: supportOffer([...chat, { role: 'assistant', content: r.text }], check),
  };
}
