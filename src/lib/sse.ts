/**
 * Incremental Server-Sent Events reader.
 *
 * Network chunks do not line up with SSE lines, so a `data:` line can arrive in
 * two or more pieces. This keeps the unfinished tail until the rest arrives.
 */
export function createSSEParser(onData: (data: string) => void) {
  let buffer = '';

  function handleLine(rawLine: string) {
    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
    if (!line.startsWith('data:')) return;
    const data = line.slice(5).trim();
    if (data) onData(data);
  }

  return {
    push(chunk: string) {
      buffer += chunk;
      let newline = buffer.indexOf('\n');
      while (newline >= 0) {
        handleLine(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf('\n');
      }
    },
    /** Call once the stream ends, in case the last line had no newline. */
    flush() {
      if (buffer) handleLine(buffer);
      buffer = '';
    },
  };
}
