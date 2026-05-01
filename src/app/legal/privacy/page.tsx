import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy — PsycheAgent',
  description: 'How PsycheAgent handles your data. Local-first, no accounts, no tracking cookies.',
};

const EFFECTIVE_DATE = 'April 30, 2026';

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl w-full px-4 py-10 prose-sm">
      <p className="text-xs uppercase tracking-[0.25em] text-primary mb-3">Legal</p>
      <h1 className="text-3xl font-bold mb-2">Privacy</h1>
      <p className="text-sm text-muted-foreground">Effective {EFFECTIVE_DATE}.</p>

      <p className="mt-6 leading-relaxed">
        PsycheAgent is designed to be useful with as little data collection as possible.
        This page describes exactly what happens when you use it. If a sentence here
        does not match how the app actually behaves, that is a bug — please report it.
      </p>

      <h2 className="mt-8 text-xl font-semibold">What is stored, and where</h2>
      <p className="mt-3 leading-relaxed">
        Everything in the following list lives in <strong>your browser&apos;s
        localStorage on this device only</strong>. We do not have a database. We do
        not have user accounts. Closing the tab does not erase it; using
        &ldquo;Clear all my data&rdquo; on the Profile page does.
      </p>
      <ul className="mt-3 list-disc pl-6 space-y-1 text-sm">
        <li>Your modular profile (assessments, worldview signals, generated personas).</li>
        <li>Chat history per persona.</li>
        <li>Your provider API key, if you chose to add one (BYOK).</li>
        <li>The active persona selection and onboarding/legal acknowledgment flags.</li>
      </ul>

      <h2 className="mt-8 text-xl font-semibold">What leaves your browser</h2>
      <p className="mt-3 leading-relaxed">
        When you press send, the message thread for the active persona is transmitted
        to whichever LLM provider you have selected (OpenAI, Anthropic, Groq, Mistral,
        or Google). The transmission goes through this app&apos;s <code>/api/chat</code> endpoint,
        which is a thin streaming proxy. It does not persist your messages.
      </p>
      <p className="mt-3 leading-relaxed">
        The provider&apos;s privacy policy applies to whatever you send them. We do not
        control how they handle it. Links:
      </p>
      <ul className="mt-2 list-disc pl-6 space-y-1 text-sm">
        <li><a className="underline" href="https://openai.com/policies/row-privacy-policy/" target="_blank" rel="noopener noreferrer">OpenAI privacy policy</a></li>
        <li><a className="underline" href="https://www.anthropic.com/legal/privacy" target="_blank" rel="noopener noreferrer">Anthropic privacy policy</a></li>
        <li><a className="underline" href="https://groq.com/privacy-policy/" target="_blank" rel="noopener noreferrer">Groq privacy policy</a></li>
        <li><a className="underline" href="https://mistral.ai/terms/#privacy-policy" target="_blank" rel="noopener noreferrer">Mistral privacy policy</a></li>
        <li><a className="underline" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google privacy policy</a></li>
      </ul>

      <h2 className="mt-8 text-xl font-semibold">Server-side logs</h2>
      <p className="mt-3 leading-relaxed">
        The <code>/api/chat</code> endpoint emits structured logs with: provider name,
        model id, message count, BYOK flag, upstream response status, latency, and a
        salted, truncated SHA-256 hash of your IP address (8 bytes). The system prompt
        is logged as a 6-byte hash so we can correlate without seeing it.
        <strong> Message content is never logged.</strong> See the{' '}
        <Link href="https://github.com/ZSturman/Psyche-Agent/blob/main/docs/SECURITY.md" className="underline">threat model</Link> for the full list.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Rate limiting</h2>
      <p className="mt-3 leading-relaxed">
        We rate-limit by IP-hash to protect the free demo provider from abuse. The hashes
        are short-lived counters; we do not retain raw IPs. If you hit a limit you will
        see a clear 429 error. You can always continue with your own API key (BYOK).
      </p>

      <h2 className="mt-8 text-xl font-semibold">Cookies and tracking</h2>
      <p className="mt-3 leading-relaxed">
        We do not set any tracking cookies. We do not use a marketing pixel or third-party
        analytics that fingerprint visitors.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Analytics and performance</h2>
      <p className="mt-3 leading-relaxed">
        When deployed on Vercel we enable <strong>Vercel Web Analytics</strong> and
        <strong> Vercel Speed Insights</strong>. These are cookie-free, do not fingerprint
        visitors, and do not transmit personal information. They record anonymous page
        views and aggregate performance metrics (LCP, INP, CLS) so we can keep the app
        fast for everyone.
      </p>
      <p className="mt-3 leading-relaxed">
        We also emit a small, fixed list of custom analytics events. None of them include
        the contents of your messages, your profile, your API keys, or any free text. The
        full list:
      </p>
      <ul className="mt-3 list-disc space-y-1 pl-6 leading-relaxed">
        <li>
          <code>chat_started</code> — fires when you send the first message in a chat
          session. Properties: provider id (e.g. <code>groq</code>) and credential mode
          (<code>app</code> or <code>user</code>).
        </li>
        <li>
          <code>assessment_completed</code> — fires when you finish an in-app assessment.
          Properties: module name (<code>personality16</code> or <code>moralFoundations</code>)
          and length (<code>short</code> or <code>full</code>).
        </li>
        <li>
          <code>profile_exported</code> — fires when you click &quot;Export JSON&quot; on the
          Profile page. No properties.
        </li>
        <li>
          <code>persona_generated</code> — fires when you regenerate the agent persona on
          the Agent page. Properties: blueprint mode id.
        </li>
        <li>
          <code>byok_configured</code> — fires once per session when you switch to your own
          API key. Properties: provider id only.
        </li>
        <li>
          <code>feedback_submitted</code> — fires when the feedback widget submits
          successfully. No properties.
        </li>
      </ul>
      <p className="mt-3 leading-relaxed">
        These events are opt-out by blocking the analytics endpoint at the network or
        ad-blocker level. They are also disabled automatically in non-production
        environments.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Feedback widget</h2>
      <p className="mt-3 leading-relaxed">
        If you submit the feedback widget, your message and any optional name/email you
        provide are sent to the configured submission endpoint (Formspree or equivalent).
        That endpoint forwards it to the operator. The current page URL is included so we
        can reproduce the issue. If you leave name and email blank, the submission is
        anonymous.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Children</h2>
      <p className="mt-3 leading-relaxed">
        PsycheAgent is intended for users 13 years of age or older. If you are under 13,
        please do not use it.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Your control</h2>
      <p className="mt-3 leading-relaxed">
        Because data lives only in your browser, you have complete control. The
        &ldquo;Clear all my data&rdquo; button on the <Link href="/profile" className="underline">Profile</Link> page wipes
        every PsycheAgent localStorage key. You can also clear site data through your
        browser&apos;s settings.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Changes</h2>
      <p className="mt-3 leading-relaxed">
        Material changes will bump the effective date at the top of this page and trigger
        a fresh first-visit acknowledgment.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Contact</h2>
      <p className="mt-3 leading-relaxed">
        Questions? Use the floating Feedback button in the corner of any page, or open an
        issue on{' '}
        <a className="underline" href="https://github.com/ZSturman/Psyche-Agent/issues" target="_blank" rel="noopener noreferrer">
          GitHub
        </a>.
      </p>

      <p className="mt-10 text-xs text-muted-foreground">
        This page is a plain-language summary. It is not legal advice. If you need a
        binding legal interpretation, consult an attorney in your jurisdiction.
      </p>

      <div className="mt-10 flex gap-4 text-sm">
        <Link className="underline" href="/legal/terms">Terms of Use</Link>
        <Link className="underline" href="/legal/responsible-use">Responsible Use</Link>
      </div>
    </article>
  );
}
