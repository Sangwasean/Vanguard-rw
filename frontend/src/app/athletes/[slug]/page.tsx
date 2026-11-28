import type { Metadata } from "next";
import { LiveAthletePortfolio } from "@/components/athlete/LiveAthletePortfolio";

type Props = { params: Promise<{ slug: string }> };

// Portfolios are private: never put an athlete's name or details in page metadata, and keep them out of search.
export const metadata: Metadata = { title: "Athlete portfolio", robots: { index: false } };

/** Every portfolio is loaded in the browser with the viewer's token; the API decides who may see it. */
export default async function AthletePage({ params }: Props) {
  const { slug } = await params;
  return <LiveAthletePortfolio slug={slug} />;
}
