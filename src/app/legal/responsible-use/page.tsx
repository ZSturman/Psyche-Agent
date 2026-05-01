import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Responsible Use — PsycheAgent',
  description: 'How to interpret personality and moral-foundations outputs without overclaiming.',
};

export default function ResponsibleUsePage() {
  return (
    <article className="mx-auto max-w-3xl w-full px-4 py-10 prose-sm">
      <p className="text-xs uppercase tracking-[0.25em] text-primary mb-3">Legal</p>
      <h1 className="text-3xl font-bold mb-2">Responsible Use</h1>
      <p className="text-sm text-muted-foreground">A short, important read.</p>

      <h2 className="mt-8 text-xl font-semibold">Personality and moral-foundations outputs are exploratory</h2>
      <p className="mt-3 leading-relaxed">
        PsycheAgent combines self-report inputs from the 16 Personalities framework, the
        Moral Foundations questionnaire, and (optionally) other modules into a prompt
        for a large language model. Even when every module is filled in honestly, the
        result is a <strong>conversational simulation</strong>, not a clinical
        assessment, not a personality test result, and not a measurement of any specific
        person&apos;s psychology.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Measured vs placeholder vs missing</h2>
      <p className="mt-3 leading-relaxed">
        The Profile dashboard intentionally distinguishes between three states for every
        module:
      </p>
      <ul className="mt-2 list-disc pl-6 space-y-1 text-sm">
        <li><strong>Measured</strong> — you took the assessment in this app or imported a real result.</li>
        <li><strong>Placeholder</strong> — a default scaffold so the persona has something to work with. Not a real measurement.</li>
        <li><strong>Missing</strong> — not yet provided. The persona will not pretend it has data.</li>
      </ul>
      <p className="mt-3 leading-relaxed">
        We separate these on purpose so neither you nor the LLM treats default
        scaffolding as if it were a measurement.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Don&apos;t use this for high-stakes judgments</h2>
      <ul className="mt-2 list-disc pl-6 space-y-1 text-sm">
        <li>Not for hiring decisions or workplace evaluations.</li>
        <li>Not for legal proceedings, custody disputes, or court testimony.</li>
        <li>Not for medical, psychiatric, or therapeutic assessment.</li>
        <li>Not for evaluating the personality of someone who has not consented.</li>
      </ul>
      <p className="mt-3 leading-relaxed">
        If you need any of those, talk to a licensed professional.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Be careful with what you paste</h2>
      <p className="mt-3 leading-relaxed">
        Anything you send into chat goes to your selected LLM provider. Treat it like
        you would any third-party service: don&apos;t paste secrets, identifying details
        of other people without consent, or content you would not want a vendor to
        store.
      </p>

      <p className="mt-10 text-xs text-muted-foreground">
        Plain-language summary. Not medical, legal, or psychological advice.
      </p>

      <div className="mt-10 flex gap-4 text-sm">
        <Link className="underline" href="/legal/privacy">Privacy</Link>
        <Link className="underline" href="/legal/terms">Terms of Use</Link>
      </div>
    </article>
  );
}
