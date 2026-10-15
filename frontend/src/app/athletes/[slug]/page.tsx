import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Ruler, School } from "lucide-react";
import { getAthlete, getAthletes } from "@/lib/api";
import { fullName } from "@/lib/utils";
import { SPORT_CONFIG } from "@/lib/sports";
import { PortfolioHeader } from "@/components/athlete/PortfolioHeader";
import { SportTabs } from "@/components/athlete/SportTabs";
import { MilestoneTimeline } from "@/components/athlete/MilestoneTimeline";
import { ActionBar } from "@/components/athlete/ActionBar";
import { RoleGate } from "@/components/session/RoleGate";

type Props = { params: { slug: string } };

export async function generateStaticParams() {
  return (await getAthletes()).map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getAthlete(params.slug);
  if (!a) return { title: "Athlete not found" };
  const sports = a.sports.map((s) => SPORT_CONFIG[s.sport].label).join(", ");
  return {
    title: fullName(a),
    description: `${fullName(a)}, age ${a.age}, ${sports} from ${a.district}. Stats, highlights and milestones.`,
  };
}

export default async function AthletePage({ params }: Props) {
  const a = await getAthlete(params.slug);
  if (!a) notFound();

  return (
    <>
      <PortfolioHeader athlete={a} />
      <div className="container-page grid gap-8 py-6 pb-32 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-8">
          <SportTabs athlete={a} />
          <section aria-labelledby="milestones-heading">
            <h2 id="milestones-heading" className="mb-4 text-xl font-bold">
              Milestones
            </h2>
            <MilestoneTimeline milestones={a.milestones} />
          </section>
        </div>

        <aside className="space-y-4">
          <section className="panel p-4">
            <h2 className="mb-2 text-lg font-bold">About</h2>
            <p className="text-sm leading-relaxed">{a.bio}</p>
          </section>
          <section className="panel p-4">
            <h2 className="mb-3 text-lg font-bold">Physical profile</h2>
            <dl className="space-y-2 text-sm">
              {a.heightCm && (
                <div className="flex items-center justify-between">
                  <dt className="flex items-center gap-2 text-mute">
                    <Ruler className="h-4 w-4" aria-hidden="true" />
                    Height
                  </dt>
                  <dd className="font-semibold">{a.heightCm} cm</dd>
                </div>
              )}
              {a.weightKg && (
                <div className="flex items-center justify-between">
                  <dt className="text-mute">Weight</dt>
                  <dd className="font-semibold">{a.weightKg} kg</dd>
                </div>
              )}
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-mute">
                  <School className="h-4 w-4" aria-hidden="true" />
                  Location
                </dt>
                <dd className="text-right font-semibold">
                  {a.sector}, {a.district}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-mute">
              Contact details are private. Verified scouts and coaches send a
              request that the guardian approves.
            </p>
          </section>
        </aside>
      </div>
      <RoleGate allow={["SCOUT", "ORG_ADMIN"]}>
        <ActionBar name={fullName(a)} slug={a.slug} />
      </RoleGate>
    </>
  );
}
