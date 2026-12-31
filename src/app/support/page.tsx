import Link from 'next/link';
import type { Metadata } from 'next';
import { ABUSE_RESOURCES, CRISIS_RESOURCES, HELPLINE_DIRECTORY_URL } from '@/lib/crisis';

export const metadata: Metadata = {
  title: 'Crisis support',
  description: 'Where to find a person to talk to if you are in crisis.',
};

export default function SupportPage() {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold">Crisis support</h1>
      <p className="mt-4 leading-relaxed">
        <strong>If you or someone else is in immediate danger, call your local emergency number now</strong>{' '}
        (911 in the US and Canada, 999 or 112 in the UK and Ireland, 000 in Australia).
      </p>
      <p className="mt-3 leading-relaxed">
        If you are thinking about suicide or hurting yourself, or you are worried about someone, these services
        will connect you with a trained person. You do not need to be certain that it counts as a crisis.
      </p>

      <ul className="mt-6 space-y-3">
        {CRISIS_RESOURCES.map((item) => (
          <li key={item.url} className="rounded-2xl border border-border bg-card p-4">
            <div className="text-xs text-muted-foreground">{item.region}</div>
            <a className="font-semibold underline" href={item.url} target="_blank" rel="noopener noreferrer">{item.name}</a>
            <p className="mt-1 text-sm">{item.detail}</p>
          </li>
        ))}
        <li className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Everywhere else</div>
          <a className="font-semibold underline" href={HELPLINE_DIRECTORY_URL} target="_blank" rel="noopener noreferrer">Find a Helpline</a>
          <p className="mt-1 text-sm">A directory of free helplines, listed by country and topic.</p>
        </li>
      </ul>

      <h2 className="mt-10 text-xl font-semibold">If someone is hurting or controlling you</h2>
      <p className="mt-3 leading-relaxed">
        It is not your fault, and you can talk to someone in confidence. If someone might check this device, clear
        your chat and your browser history, or use another device.
      </p>
      <ul className="mt-4 space-y-3">
        {ABUSE_RESOURCES.map((item) => (
          <li key={item.url} className="rounded-2xl border border-border bg-card p-4">
            <div className="text-xs text-muted-foreground">{item.region}</div>
            <a className="font-semibold underline" href={item.url} target="_blank" rel="noopener noreferrer">{item.name}</a>
            <p className="mt-1 text-sm">{item.detail}</p>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-xl font-semibold">What PsycheAgent can and cannot do</h2>
      <p className="mt-3 leading-relaxed">
        PsycheAgent is an AI chat app. No person reads your conversations, so nobody will notice if you are in
        danger. It is not therapy or medical care, and its personality results are not a diagnosis. The AI is told
        to step out of character and point to services like these when a message suggests a crisis, but it can get
        that wrong. Please use the services above rather than relying on it.{' '}
        <Link href="/legal/crisis-protocol" className="underline">What happens in a crisis</Link> explains how it works and how often it is wrong.
      </p>
      <p className="mt-3 leading-relaxed">
        If a conversation here leaves you feeling worse, it is fine to stop. Talking to someone you trust, or to a
        doctor or counselor, will help more than another reply.
      </p>
    </article>
  );
}
