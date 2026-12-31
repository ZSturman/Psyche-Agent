/** Size limits shared by the browser (which trims to fit) and /api/chat (which enforces them). */

export const MAX_MESSAGES = 40;
export const MAX_MESSAGE_CHARS = 8_000;
/** The system prompt describes a whole profile, so it gets more room than a message. */
export const MAX_SYSTEM_CHARS = 20_000;
export const MAX_TOTAL_CHARS = 60_000;

const SHORTENED = '\n\n[… shortened …]';

type SizedMessage = { role: string; content: string };

/**
 * Keeps the system prompt and as many of the newest messages as fit, so a long
 * conversation keeps working instead of being rejected. The result always ends
 * with the newest message, and starts on a user turn when one is left.
 */
export function trimHistory<T extends SizedMessage>(
  messages: T[],
  maxTotalChars: number = MAX_TOTAL_CHARS
): T[] {
  const system = messages[0]?.role === 'system' ? messages[0] : null;
  const history = (system ? messages.slice(1) : messages).filter((m) => m.content.trim());
  const maxCount = MAX_MESSAGES - (system ? 1 : 0);

  let room = maxTotalChars - (system?.content.length ?? 0);
  const kept: T[] = [];

  for (let i = history.length - 1; i >= 0 && kept.length < maxCount; i--) {
    const message = history[i];
    const content =
      message.content.length > MAX_MESSAGE_CHARS
        ? message.content.slice(0, MAX_MESSAGE_CHARS - SHORTENED.length) + SHORTENED
        : message.content;
    // The newest message is always sent, even if the system prompt is large.
    if (kept.length > 0 && content.length > room) {
      // The start of a long message is better than no trace of it, such as a report somebody pasted.
      if (message.role === 'user' && room >= 500) kept.unshift({ ...message, content: content.slice(0, room - SHORTENED.length) + SHORTENED });
      break;
    }
    room -= content.length;
    kept.unshift(content === message.content ? message : { ...message, content });
  }

  while (kept.length > 1 && kept[0].role === 'assistant') kept.shift();
  return system ? [system, ...kept] : kept;
}

/** The shared demo key sends a shorter history than a visitor's own key does. */
export const DEMO_MAX_INPUT_CHARS = 14_000;
