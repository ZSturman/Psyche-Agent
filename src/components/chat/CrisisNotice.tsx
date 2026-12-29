import Link from 'next/link';
import { CRISIS_RESOURCES, HELPLINE_DIRECTORY_URL } from '@/lib/crisis';

/** Shown in the chat when a message suggests someone may be at risk. */
export default function CrisisNotice() {
  return (
    <div id="crisis-notice" role="alert" aria-label="Support options" className="scroll-mt-44 rounded-2xl border border-primary/40 bg-card p-4 text-sm leading-6">
      <p className="font-semibold text-foreground">If you, or someone you know, might be thinking about suicide or self-harm, you can talk to a person now.</p>
      <p className="mt-1 text-foreground">
        If you are in immediate danger, call your local emergency number. This chat is an AI and cannot help in an emergency.
      </p>
      <ul className="mt-2 space-y-1">
        {CRISIS_RESOURCES.map((item) => (
          <li key={item.url}>
            <span className="text-muted-foreground">{item.region}: </span>
            <a className="font-medium underline" href={item.url} target="_blank" rel="noopener noreferrer">{item.name}</a>
            <span>. {item.detail}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2">
        Somewhere else?{' '}
        <a className="underline" href={HELPLINE_DIRECTORY_URL} target="_blank" rel="noopener noreferrer">Find a helpline in your country</a>
        {' '}or see <Link className="underline" href="/support">all support options</Link>.
      </p>
    </div>
  );
}
