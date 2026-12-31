import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'How PsycheAgent handles your data. No accounts, no tracking cookies.',
};

const EFFECTIVE_DATE = 'December 30, 2026';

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
        localStorage on this device only</strong>. There are no user accounts, and we keep
        no copy of it. Closing the tab does not erase it; using
        &ldquo;Clear all my data&rdquo; on the Profile page does.
      </p>
      <ul className="mt-3 list-disc pl-6 space-y-1 text-sm">
        <li>Your profile: assessment results, any political or religious view you typed in, and the personas made from them.</li>
        <li>Answers to a questionnaire you have not finished, so you can carry on later.</li>
        <li>Chat history per persona.</li>
        <li>Your provider API key, if you added one. It is not encrypted, so remove it on a shared computer.</li>
        <li>The active persona selection and onboarding/legal acknowledgment flags.</li>
      </ul>

      <h2 className="mt-8 text-xl font-semibold">What leaves your browser</h2>
      <p className="mt-3 leading-relaxed">
        When you press send, the recent messages in that chat and the persona&apos;s instructions go to the AI
        provider that writes the reply. If you chat with a persona built from your own data, those instructions
        include details from your profile: scores, attachment and wellbeing answers, and any political or religious
        view you entered yourself. You can read the exact text under &ldquo;Prompt&rdquo; before you send anything.
        Views the app only suggests are never included.
      </p>
      <p className="mt-3 leading-relaxed">
        For OpenAI, Anthropic, Groq, Mistral, Google, and Cloudflare, the request passes through this app&apos;s{' '}
        <code>/api/chat</code> endpoint, along with your API key if you use one. The endpoint passes them on and does
        not store them. If you choose a local server on your own computer, a hosted copy of PsycheAgent connects your
        browser to it directly and your messages do not reach us.
      </p>
      <p className="mt-3 leading-relaxed">
        The provider handles what you send under its own policy, which may include keeping it for a time to check for
        abuse. Google may use content sent with a free-tier Gemini key to improve its products, and people may review
        it. In the free demo, messages go through our account with the provider named in Chat Setup.
      </p>
      <ul className="mt-2 list-disc pl-6 space-y-1 text-sm">
        <li><a className="inline-block py-1 underline" href="https://openai.com/policies/row-privacy-policy/" target="_blank" rel="noopener noreferrer">OpenAI privacy policy</a></li>
        <li><a className="inline-block py-1 underline" href="https://www.anthropic.com/legal/privacy" target="_blank" rel="noopener noreferrer">Anthropic privacy policy</a></li>
        <li><a className="inline-block py-1 underline" href="https://groq.com/privacy-policy/" target="_blank" rel="noopener noreferrer">Groq privacy policy</a></li>
        <li><a className="inline-block py-1 underline" href="https://legal.mistral.ai/terms/privacy-policy" target="_blank" rel="noopener noreferrer">Mistral privacy policy</a></li>
        <li><a className="inline-block py-1 underline" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google privacy policy</a></li>
        <li><a className="inline-block py-1 underline" href="https://developers.cloudflare.com/workers-ai/platform/data-usage/" target="_blank" rel="noopener noreferrer">Cloudflare Workers AI data usage</a></li>
      </ul>

      <h2 className="mt-8 text-xl font-semibold">The safety check</h2>
      <p className="mt-3 leading-relaxed">
        Before each reply, the app asks the same AI model one more question: does this conversation suggest that
        someone is in danger or grieving, that you are under 18, or that you want help choosing between people? Your last 24 messages, some of the
        character&apos;s, and any earlier one that sounded alarming are sent again for this, some of them shortened. It goes to the provider you chose and nobody else, and with your own key it adds a little to
        your cost. The answer changes how the character replies and whether support services are shown. It is held in
        this page&apos;s memory, and it is not saved, logged, or reported to anyone. No person sees it. It can be wrong in both
        directions.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Server logs</h2>
      <p className="mt-3 leading-relaxed">
        For each chat request the server logs the provider, model, number of messages, whether your own key was used,
        whether the reply arrived, whether the safety check could be made (not what it found), how long it took, and a shortened, salted hash of your IP address. <strong>It does not log message
        text, persona instructions, or API keys.</strong> See the{' '}
        <Link href="https://github.com/ZSturman/Psyche-Agent/blob/main/docs/SECURITY.md" className="underline">security notes</Link> for details.
      </p>
      <p className="mt-3 leading-relaxed">
        If this copy is hosted on Vercel, Vercel also processes standard request data such as IP address, browser type, and the
        page requested, and keeps logs for a limited time under its own policy.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Usage limits</h2>
      <p className="mt-3 leading-relaxed">
        To prevent abuse we count requests using the same hash of your IP address. If you have a personal invitation,
        your daily demo messages are counted against it instead, and the operator&apos;s label for it is stored with it.
        The counters may be held in a database run by Upstash. They contain no message content. Those about you expire
        within a day for normal limits and two days for the free demo. The demo&apos;s total spending, which
        identifies nobody, is kept for about a month.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Cookies and tracking</h2>
      <p className="mt-3 leading-relaxed">
        We do not set any tracking cookies. If you enter an access code for the free demo, we set one
        cookie that keeps your access for 14 days. It holds a random number, not your code or your name. We do not use a marketing pixel or third-party
        analytics that fingerprint visitors.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Analytics and performance</h2>
      <p className="mt-3 leading-relaxed">
        When deployed on Vercel we enable <strong>Vercel Web Analytics</strong> and
        <strong> Vercel Speed Insights</strong>. They use no cookies and do not fingerprint
        visitors. They record page views, general details such as country, device type, and
        browser, and performance metrics (LCP, INP, CLS) so we can keep the app fast.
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
          <code>profile_exported</code> — fires when you click &quot;Download a copy&quot; on the
          Profile page. No properties.
        </li>
        <li>
          <code>persona_generated</code> — fires when you regenerate the agent persona on
          the Build page. Properties: blueprint mode id.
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
        There is no switch for this in the app, but a content blocker that blocks Vercel
        analytics stops it without affecting anything else.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Feedback</h2>
      <p className="mt-3 leading-relaxed">
        If you send the feedback form, your message, the address of the page you were on, your browser version, and any
        name or email you add go to the form service set up for this site (Formspree or similar), which passes them to
        the operator. We use them only to improve the app and to reply. If no form service is set up, the form points to
        email or GitHub instead. GitHub issues are public. To have feedback deleted, ask using the same route.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Children</h2>
      <p className="mt-3 leading-relaxed">
        PsycheAgent is for adults aged 18 or over. If you are under 18, please do not use it.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Your control</h2>
      <p className="mt-3 leading-relaxed">
        You can export or delete what is saved in this browser at any time. The
        &ldquo;Clear all my data&rdquo; button on the <Link href="/profile" className="underline">Profile</Link> page wipes
        everything PsycheAgent saved in this browser. You can also clear site data through your
        browser&apos;s settings. This does not recall messages already sent to an AI provider;
        ask that provider about those.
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
        <Link className="py-1 underline" href="/legal/terms">Terms of Use</Link>
        <Link className="py-1 underline" href="/legal/responsible-use">Responsible Use</Link>
      </div>
    </article>
  );
}
