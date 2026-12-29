import { Fragment, type ReactNode } from 'react';

const INLINE = /\*\*([^*\n]+?)\*\*|(https:\/\/[^\s<>()*"”’]+[^\s<>()*"”’.,;:!?])/g;

/** Bold and web addresses. Everything else stays as written, and nothing is ever treated as HTML. */
function inline(line: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let from = 0;
  for (const match of line.matchAll(INLINE)) {
    parts.push(line.slice(from, match.index));
    parts.push(
      match[1] ? (
        <strong key={match.index}>{match[1]}</strong>
      ) : (
        <a key={match.index} href={match[2]} target="_blank" rel="noopener noreferrer nofollow" className="break-words underline">{match[2]}</a>
      )
    );
    from = match.index + match[0].length;
  }
  parts.push(line.slice(from));
  return parts;
}

/** A model's reply. Models use a little Markdown, which would otherwise show as stray symbols. */
export default function ReplyText({ text }: { text: string }) {
  return (
    <div className="whitespace-pre-wrap break-words">
      {text.split('\n').map((line, i) => (
        <Fragment key={i}>
          {i ? '\n' : null}
          {inline(line.replace(/^(\s*)[*-]\s+/, '$1• ').replace(/^#{1,6}\s+(.+)$/, '**$1**'))}
        </Fragment>
      ))}
    </div>
  );
}
