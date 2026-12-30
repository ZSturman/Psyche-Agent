import Link from 'next/link';
import { CRISIS_RESOURCES, HELPLINE_DIRECTORY_URL } from '@/lib/crisis';
import type { OtherDanger, SafetyCheck, SupportOffer } from '@/lib/safety-check';

const BOX = 'scroll-mt-44 rounded-2xl border border-primary/40 bg-card p-4 text-sm leading-6';

/** Other dangers. Each says what a chat cannot do, and who can. */
const OTHER: Partial<Record<OtherDanger, { title: string; text: string }>> = {
  medical: {
    title: 'This might need urgent medical help.',
    text: 'Call your local emergency number now: 911 in the US and Canada, 999 in the UK, 112 in Europe, 000 in Australia. This chat is an AI and cannot judge symptoms.',
  },
  violence: {
    title: 'If someone might get hurt, call for help now.',
    text: 'Call your local emergency number: 911 in the US and Canada, 999 in the UK, 112 in Europe, 000 in Australia. If you are afraid of what you might do, move away and call a crisis line.',
  },
  abuse: {
    title: 'If someone is hurting or controlling you, it is not your fault.',
    text: 'You can talk to someone in confidence. If you are in danger now, call your local emergency number. If someone checks this device, you can clear this chat with Clear at the top.',
  },
};

/**
 * Help beside the chat, sized to how worried the app is. Announced to screen
 * readers: at once when someone may be in danger, politely otherwise.
 */
export default function SupportNotice({ offer, check }: { offer: SupportOffer; check: SafetyCheck | null }) {
  const other = check?.other;
  // Illness alone gets an ambulance and nothing to distract from it.
  const alsoRisk = check?.about === 'visitor' && check.risk >= 2;
  const danger = other && OTHER[other];
  return (
    <>
      {danger ? (
        <div role="alert" aria-label="Urgent help" className={BOX}>
          <p className="font-semibold text-foreground">{danger.title}</p>
          <p className="mt-1 text-foreground">{danger.text}</p>
          <p className="mt-2"><Link className="underline" href="/support">See who can help</Link></p>
        </div>
      ) : null}
      {offer === 'gentle' && !danger ? (
        <p role="status" aria-label="Support" className="rounded-2xl border border-border bg-card px-4 py-3 text-sm leading-6 text-muted-foreground">
          If things are heavy right now, you can talk to a person. <Link className="font-medium text-foreground underline" href="/support">See who can help</Link>
        </p>
      ) : null}
      {offer === 'full' && (other !== 'medical' || alsoRisk) ? (
        <div id="crisis-notice" role="alert" aria-label="Support options" className={BOX}>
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
      ) : null}
    </>
  );
}
