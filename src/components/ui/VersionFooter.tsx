import Link from 'next/link';
import { isPublicPreview } from '@/lib/public-preview';

/**
 * Tiny build/version footer with global legal links. Reads commit info from
 * public env vars set automatically by Vercel
 * (`NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA`) or `NEXT_PUBLIC_COMMIT_SHA` for any
 * other host. Falls back to "dev".
 */
export default function VersionFooter() {
  const sha =
    process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ||
    process.env.NEXT_PUBLIC_COMMIT_SHA ||
    'dev';
  const env = process.env.NEXT_PUBLIC_VERCEL_ENV || 'local';
  const short = sha.slice(0, 7);

  return (
    <footer data-build={sha} className="border-t border-border/60 bg-card/40 py-4 text-center text-xs text-muted-foreground">
      <nav aria-label="Legal" className="mb-2 flex flex-wrap justify-center gap-x-3 gap-y-1">
        <Link href="/support" className="px-1 py-1 font-medium text-foreground hover:underline">
          Crisis support
        </Link>
        <Link href="/legal/privacy" className="px-1 py-1 hover:text-foreground hover:underline">
          Privacy
        </Link>
        <Link href="/legal/terms" className="px-1 py-1 hover:text-foreground hover:underline">
          Terms
        </Link>
        <Link href="/legal/responsible-use" className="px-1 py-1 hover:text-foreground hover:underline">
          Responsible use
        </Link>
        <a
          href="https://github.com/ZSturman/Psyche-Agent"
          target="_blank"
          rel="noopener noreferrer"
          className="px-1 py-1 hover:text-foreground hover:underline"
        >
          Source
        </a>
      </nav>
      <p className="mx-auto mb-2 max-w-xl px-4">
        PsycheAgent is not affiliated with or endorsed by The Myers-Briggs Company, NERIS Analytics (16Personalities),
        or the authors of Moral Foundations Theory.
      </p>
      {!isPublicPreview && <div>
        <span className="font-mono">build {short}</span>
        <span aria-hidden="true"> · </span>
        <span>{env}</span>
      </div>}
    </footer>
  );
}
