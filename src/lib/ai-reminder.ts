const THREE_HOURS = 3 * 60 * 60 * 1000;

/**
 * Before which messages the chat repeats that this is an AI: the first one, and again whenever
 * three hours have passed since the last reminder. Some places require this of apps that keep
 * people company, and it is honest everywhere else. A date that cannot be read is skipped.
 */
export function reminderIndexes(messages: { timestamp: string }[]): Set<number> {
  const shown = new Set<number>();
  let last = -Infinity;
  messages.forEach(({ timestamp }, i) => {
    const time = Date.parse(timestamp);
    if (i === 0 || time - last >= THREE_HOURS) {
      shown.add(i);
      last = Number.isNaN(time) ? last : time;
    }
  });
  return shown;
}
