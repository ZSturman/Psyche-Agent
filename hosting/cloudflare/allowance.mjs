/** Cloudflare counts Workers AI in "neurons". These are the prices of Gemma 4 26B, per million tokens. */
const INPUT = 9091;
const OUTPUT = 27273;

export const neurons = (input, output) => Math.ceil((input * INPUT + output * OUTPUT) / 1_000_000);

/** Deliberately high: English averages about four characters to a token, and this assumes two. */
export function worstCase(messages, maxOutput) {
  const characters = messages.reduce((sum, m) => {
    const text = String(m.content);
    const ascii = text.replace(/[^\x00-\x7f]/g, '').length;
    return sum + 16 + ascii + (text.length - ascii) * 4;
  }, 0);
  return neurons(200 + characters / 2, maxOutput);
}
