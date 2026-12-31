import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms of Use',
  description: 'Plain-language terms for using PsycheAgent.',
};

const EFFECTIVE_DATE = 'December 30, 2026';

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
        You must be at least 18 years old to use PsycheAgent.
      </p>

      <h2 className="mt-8 text-xl font-semibold">No medical or clinical claims</h2>
      <p className="mt-3 leading-relaxed">
        PsycheAgent is an exploratory tool that combines self-report psychometric inputs
        (16-type personality, Moral Foundations, and others) into prompts for large language
        models. Its outputs are <strong>not</strong> a medical diagnosis, psychological
        evaluation, mental-health treatment, or substitute for professional advice. Do
        not rely on it for clinical decisions, hiring decisions, custody decisions, or
        any high-stakes assessment of another person.
      </p>
      <p className="mt-3 leading-relaxed">
        PsycheAgent is not a crisis service and nobody monitors conversations. An automatic check may show you support
        services. If it stays silent, that does not mean you are fine. If you are
        in danger or thinking about hurting yourself, contact your local emergency number
        or one of the services on the <Link href="/support" className="underline">crisis support page</Link>.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Fictional characters</h2>
      <p className="mt-3 leading-relaxed">
        The premade characters are invented. Their names, politics, religion, and work
        describe one made-up person each. They do not speak for any group, and they are
        not based on real people.
      </p>

      <h2 className="mt-8 text-xl font-semibold">No affiliation</h2>
      <p className="mt-3 leading-relaxed">
        PsycheAgent is not affiliated with, endorsed by, or sponsored by The Myers-Briggs
        Company, NERIS Analytics (16Personalities), or the authors of Moral Foundations
        Theory. Those names belong to their owners and are mentioned only to say so.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Private beta</h2>
      <p className="mt-3 leading-relaxed">
        This is a test version. Features, limits, and the free demo can change or stop at
        any time, and data saved in your browser may not carry over to later versions.
        Please do not share your access code.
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
        incurred under that key. The app stores it in your browser and sends it through our server to the
        provider you selected, without keeping a copy. Do not paste keys you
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
        <li>Imitate a real person without their consent, or present a persona&apos;s replies as what a real group believes.</li>
        <li>Generate malware, phishing content, or instructions for weaponized harm.</li>
        <li>Attempt to bypass rate limits, the origin guard, or the kill switch on <code>/api/chat</code>.</li>
        <li>Decide about another person, such as who to hire, promote, dismiss, admit, insure, or rent to, using scores, types, or replies from the app.</li>
        <li>Resell or rebadge the free demo provider as your own service.</li>
      </ul>
      <p className="mt-3 leading-relaxed">
        We reserve the right to disable the free demo provider at any time and to refuse
        service to abusive traffic without notice.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Source code</h2>
      <p className="mt-3 leading-relaxed">
        PsycheAgent&apos;s source code is published under the MIT license in its GitHub
        repository. These terms apply to the hosted copy you are using; the license
        covers the source code itself.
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
        <Link className="py-1 underline" href="/legal/privacy">Privacy</Link>
        <Link className="py-1 underline" href="/legal/responsible-use">Responsible Use</Link>
      </div>
    </article>
  );
}
