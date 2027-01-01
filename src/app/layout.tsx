import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import { getSiteUrl, isIndexable } from "@/lib/site";
import { isPublicPreview } from "@/lib/public-preview";
import Navigation from "@/components/ui/Navigation";
import FeedbackWidget from "@/components/ui/FeedbackWidget";
import VersionFooter from "@/components/ui/VersionFooter";
import OnboardingOverlay from "@/components/onboarding/OnboardingOverlay";

const title = isPublicPreview
  ? "PsycheAgent: Build a fictional character from your answers"
  : "PsycheAgent: AI characters from personality and values profiles";
const description = isPublicPreview
  ? "Take informal questionnaires and build a fictional character from your personality and values. No account needed."
  : "Chat with AI characters who hold different values, or build one from your own personality and moral-values data. No account needed.";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: { default: title, template: "%s | PsycheAgent" },
  description,
  openGraph: { title, description, siteName: "PsycheAgent", type: "website" },
  twitter: { card: "summary_large_image" },
  robots: isIndexable() ? undefined : { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <a href="#main" className="skip-link">Skip to main content</a>
        <Navigation />
        <main id="main" className="flex-1 flex flex-col" tabIndex={-1}>{children}</main>
        <VersionFooter />
        {!isPublicPreview && <FeedbackWidget />}
        {!isPublicPreview && <OnboardingOverlay />}
        {/* These scripts exist only on Vercel, which sets VERCEL when it builds. */}
        {!isPublicPreview && process.env.VERCEL ? <><Analytics /><SpeedInsights /></> : null}
      </body>
    </html>
  );
}
