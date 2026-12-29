/** What the questionnaires can and cannot show, with sources. */
const link = 'underline hover:text-foreground';

const PERSONALITY = (
  <>
    <li>
      The four letters split a sliding scale in two. Someone at 49 and someone at 51 get different letters although they answered almost alike.
    </li>
    <li>
      In a{' '}
      <a className={link} href="https://pubmed.ncbi.nlm.nih.gov/2709300/" target="_blank" rel="noopener noreferrer">1989 study of 468 adults</a>
      , the best-known type questionnaire turned out to measure parts of four of the “Big Five” traits, which researchers use more widely. It did not support sorting people into types.
    </li>
  </>
);

const MORAL = (
  <>
    <li>
      Moral Foundations Theory is an active area of research, and it is debated. A{' '}
      <a className={link} href="https://darkwing.uoregon.edu/~gsaucier/SaucierIurino2020MoralFoundationsCrossCulturalMeasurementNonInvariance.pdf" target="_blank" rel="noopener noreferrer">study in 27 countries</a>
      {' '}found that scores from a short form of the original questionnaire could not be compared fairly between countries.
    </li>
    <li>
      The researchers’{' '}
      <a className={link} href="https://par.nsf.gov/servlets/purl/10531651" target="_blank" rel="noopener noreferrer">newer questionnaire</a>
      {' '}splits fairness into equality and proportionality, and leaves out liberty because it is not agreed to be a foundation. Ours has one fairness score and includes liberty.
    </li>
  </>
);

export default function EvidenceNote({ about }: { about: 'personality' | 'moral' | 'both' }) {
  return (
    <details className="mt-5 rounded-2xl border border-border bg-background px-4 py-3 text-sm text-muted-foreground">
      <summary className="cursor-pointer font-medium text-foreground">How much can you trust the result?</summary>
      <ul className="mt-3 list-disc space-y-2 pl-5 leading-6">
        <li>
          We wrote these questions ourselves, and nobody has tested whether they measure what they aim to. There is no comparison group, so 70 does not mean “higher than most people”.
        </li>
        <li>Your mood, and how you read a question, change the numbers. Small differences mean nothing.</li>
        {about !== 'moral' ? PERSONALITY : null}
        {about !== 'personality' ? MORAL : null}
        <li>Use the result to shape a character to talk to. Do not use it to choose a job or a partner, or to judge anyone’s health.</li>
      </ul>
    </details>
  );
}
