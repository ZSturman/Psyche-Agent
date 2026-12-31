import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Responsible Use',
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
        PsycheAgent combines self-report inputs from a 16-type personality questionnaire, a
        Moral Foundations questionnaire, and (optionally) other modules into a prompt
        for a large language model. Even when every module is filled in honestly, the
        result is a <strong>conversational simulation</strong>, not a clinical
        assessment, not a personality test result, and not a measurement of any specific
        person&apos;s psychology.
      </p>

      <h2 className="mt-8 text-xl font-semibold">What the questionnaires can and cannot tell you</h2>
      <p className="mt-3 leading-relaxed">
        The in-app questionnaires are informal. We wrote them ourselves around ideas from published theories. Neither
        is the official version of any test, and neither has been validated. Sixteen-type systems are popular, but researchers have long criticized them: many people
        get a different type when they retake one, and most people score near the middle rather than at either end.
        Trait models such as the Big Five have much stronger support. Moral Foundations Theory is an active research
        area, and its categories are still debated. Treat a result as a way to start a conversation.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Characters are individuals, not groups</h2>
      <p className="mt-3 leading-relaxed">
        The premade characters are fictional. A conservative, a Buddhist, or an atheist character is one invented
        person, not a picture of what conservatives, Buddhists, or atheists think. A personality type does not decide
        someone&apos;s politics, religion, or abilities. AI models can also repeat stereotypes from their training
        data, so if a character reduces a group to a cliché, please tell us with the Feedback button.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Looking after yourself</h2>
      <p className="mt-3 leading-relaxed">
        Some conversations here touch on hard subjects, and debate mode is meant to push back. Stop whenever you want.
        PsycheAgent is not therapy, it does not know you, and a wellbeing score is not a mental-health check.
        If you are in crisis or thinking about hurting yourself, please contact one of the services on
        the <Link href="/support" className="underline">crisis support page</Link>. If a conversation suggests a
        crisis, the chat shows those services too. An AI model makes that judgement, so it misses things and is
        sometimes wrong. It is not reported to anyone. See{' '}
        <Link href="/legal/crisis-protocol" className="underline">what happens in a crisis</Link>.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Measured vs placeholder vs missing</h2>
      <p className="mt-3 leading-relaxed">
        The Profile dashboard intentionally distinguishes between three states for every
        module:
      </p>
      <ul className="mt-2 list-disc pl-6 space-y-1 text-sm">
        <li><strong>Measured</strong> — you took the questionnaire in this app, typed in a value, or imported a result.</li>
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
        <Link className="py-1 underline" href="/legal/privacy">Privacy</Link>
        <Link className="py-1 underline" href="/legal/terms">Terms of Use</Link>
      </div>
    </article>
  );
}
