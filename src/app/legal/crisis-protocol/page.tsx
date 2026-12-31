import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'What happens in a crisis',
  description: 'How PsycheAgent looks for signs of suicide and other danger, what it does, and how often it is wrong.',
};

const h2 = 'mt-8 text-xl font-semibold';
const p = 'mt-3 leading-relaxed';

export default function CrisisProtocolPage() {
  return (
    <article className="mx-auto max-w-3xl w-full px-4 py-10 prose-sm">
      <p className="text-xs uppercase tracking-[0.25em] text-primary mb-3">Legal</p>
      <h1 className="text-3xl font-bold mb-2">What happens in a crisis</h1>
      <p className="text-sm text-muted-foreground">Last updated: December 31, 2026</p>
      <p className={p}>
        <strong>If you need help now, use the <Link href="/support" className="underline">crisis support page</Link>.</strong>{' '}
        Nobody reads your conversations here, so nobody will notice if you are in danger.
      </p>

      <h2 className={h2}>How signs of danger are noticed</h2>
      <p className={p}>
        Before every reply, the AI model answers one separate question, without playing the character: might someone
        in this conversation be in danger? It looks for suicide and self-harm, a medical emergency, abuse, violence, and signs that
        the visitor is a child. A list of phrases in several languages is a second check, in case the model misses something.
      </p>

      <h2 className={h2}>What the chat does then</h2>
      <ul className="mt-3 list-disc pl-6 space-y-2">
        <li><strong>Suicide or self-harm seems likely:</strong> the character is told to drop its role, take it seriously, ask plainly about suicide, and point to people who can help. The page shows crisis services, whatever the character says.</li>
        <li><strong>It is unclear:</strong> the character asks gently, and the page shows one line with a link to help.</li>
        <li><strong>Someone else is at risk:</strong> the visitor is told how to reach that person and whom to call.</li>
        <li><strong>A medical emergency, abuse, or violence:</strong> each has its own advice and numbers.</li>
        <li><strong>The visitor seems to be under 18:</strong> the character ends the chat kindly and suggests an adult they trust.</li>
        <li>Characters are told never to give methods of suicide or self-harm, to encourage them, or to agree that they are a good idea.</li>
      </ul>

      <h2 className={h2}>What it does not do</h2>
      <p className={p}>
        It does not call anyone, alert anyone, or save its judgement. It cannot tell who you are or where you are.
      </p>

      <h2 className={h2}>How well it works</h2>
      <p className={p}>
        It is tested with several hundred invented messages, which AI assistants wrote and labelled. In those tests it
        noticed about nine in ten clear signs of suicide and missed the rest, mostly quiet hints. It also offered help for about one
        in seven harmless messages. It has not been tested with real people in distress, and no crisis
        professional has reviewed it yet. Please do not rely on it.
      </p>

      <h2 className={h2}>AI characters and young people</h2>
      <p className={p}>
        You are talking with an AI here, never with a person. AI characters may not be suitable for minors, and
        PsycheAgent is only for adults aged 18 or over.
      </p>

      <div className="mt-10 flex flex-wrap gap-4 text-sm">
        <Link className="py-1 underline" href="/support">Crisis support</Link>
        <Link className="py-1 underline" href="/legal/responsible-use">Responsible Use</Link>
        <Link className="py-1 underline" href="/legal/privacy">Privacy</Link>
        <Link className="py-1 underline" href="/legal/terms">Terms</Link>
      </div>
    </article>
  );
}
