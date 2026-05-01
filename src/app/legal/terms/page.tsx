import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms of Use — PsycheAgent',
  description: 'Plain-language terms for using PsycheAgent.',
};

const EFFECTIVE_DATE = 'April 30, 2026';

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl w-full px-4 py-10 prose-sm">
      <p className="text-xs uppercase tracking-[0.25em] text-primary mb-3">Legal</p>
      <h1 className="text-3xl font-bold mb-2">Terms of Use</h1>
      <p className="text-sm text-muted-foreground">Effective {EFFECTIVE_DATE}.</p>

      <p className="mt-6 leading-relaxed">
        These terms govern your use of PsycheAgent (&ldquo;the app&rdquo;). By using the app
        you agree to them. If you do not agree, please stop using the app.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Eligibility</h2>
      <p className="mt-3 leading-relaxed">
        You must be at least 13 years old to use PsycheAgent.
      </p>

      <h2 className="mt-8 text-xl font-semibold">No medical or clinical claims</h2>
      <p className="mt-3 leading-relaxed">
        PsycheAgent is an exploratory tool that combines self-report psychometric inputs
        (16 Personalities, Moral Foundations, and others) into prompts for large language
        models. Its outputs are <strong>not</strong> a medical diagnosis, psychological
        evaluation, mental-health treatment, or substitute for professional advice. Do
        not rely on it for clinical decisions, hiring decisions, custody decisions, or
        any high-stakes assessment of another person.
      </p>

      <h2 className="mt-8 text-xl font-semibold">As-is, no warranty</h2>
      <p className="mt-3 leading-relaxed">
        The app is provided &ldquo;as is&rdquo; without warranty of any kind, express or
        implied, including merchantability, fitness for a particular purpose, accuracy,
        and non-infringement. The operator is not liable for indirect, incidental, or
        consequential damages arising out of your use of the app to the maximum extent
        permitted by law.
      </p>

      <h2 className="mt-8 text-xl font-semibold">LLM output disclaimer</h2>
      <p className="mt-3 leading-relaxed">
        Large language models can produce confidently incorrect, biased, or fabricated
        content. You are responsible for evaluating any output before relying on it.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Your API keys</h2>
      <p className="mt-3 leading-relaxed">
        If you bring your own API key, you are responsible for any usage and costs
        incurred under that key. The app stores it in your browser and forwards it only
        to your selected provider for the duration of a request. Do not paste keys you
        do not own.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Acceptable use</h2>
      <p className="mt-3 leading-relaxed">
        You agree not to use the app to:
      </p>
      <ul className="mt-2 list-disc pl-6 space-y-1 text-sm">
        <li>Violate the law of your jurisdiction or the policies of the underlying provider.</li>
        <li>Generate content depicting minors in a sexual or exploitative manner.</li>
        <li>Generate content intended to harass, defame, dox, or threaten an identifiable person.</li>
        <li>Generate malware, phishing content, or instructions for weaponized harm.</li>
        <li>Attempt to bypass rate limits, the origin guard, or the kill switch on <code>/api/chat</code>.</li>
        <li>Resell or rebadge the free demo provider as your own service.</li>
      </ul>
      <p className="mt-3 leading-relaxed">
        We reserve the right to disable the free demo provider at any time and to refuse
        service to abusive traffic without notice.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Open source</h2>
      <p className="mt-3 leading-relaxed">
        PsycheAgent&apos;s source code is published under the license at the repository
        root. These terms apply to the hosted instance you are currently using; the
        license governs the source code itself.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Jurisdiction</h2>
      <p className="mt-3 leading-relaxed">
        These terms are governed by the laws of the United States and the operator&apos;s
        state of residence, without regard to conflict-of-laws rules. Disputes will be
        handled in courts of competent jurisdiction in that state.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Changes</h2>
      <p className="mt-3 leading-relaxed">
        Material changes will bump the effective date and trigger a fresh first-visit
        acknowledgment. Continued use after that constitutes acceptance.
      </p>

      <p className="mt-10 text-xs text-muted-foreground">
        This page is a plain-language summary. It is not legal advice. If you need a
        binding legal interpretation, consult an attorney in your jurisdiction.
      </p>

      <div className="mt-10 flex gap-4 text-sm">
        <Link className="underline" href="/legal/privacy">Privacy</Link>
        <Link className="underline" href="/legal/responsible-use">Responsible Use</Link>
      </div>
    </article>
  );
}
