import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import Navigation from "@/components/ui/Navigation";
import FeedbackWidget from "@/components/ui/FeedbackWidget";
import VersionFooter from "@/components/ui/VersionFooter";
import OnboardingOverlay from "@/components/onboarding/OnboardingOverlay";

export const metadata: Metadata = {
  title: "PsycheAgent — Modular LLM Persona Builder",
  description: "Build an AI persona from modular psychometric inputs such as 16 Personalities, Moral Foundations, Big Five, HEXACO, VIA, RIASEC, Attachment, PERMA, and Basic Needs.",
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
        <FeedbackWidget />
        <OnboardingOverlay />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
