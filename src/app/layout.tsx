import type { Metadata } from "next";
import "./globals.css";
import Navigation from "@/components/ui/Navigation";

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
        <Navigation />
        <main className="flex-1 flex flex-col">{children}</main>
      </body>
    </html>
  );
}
