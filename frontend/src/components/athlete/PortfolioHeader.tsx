import { MapPin, ShieldCheck } from "lucide-react";
import type { Athlete } from "@/lib/types";
import { fullName } from "@/lib/utils";
import { SPORT_CONFIG } from "@/lib/sports";
import { Avatar } from "@/components/ui/Avatar";
import { Chip } from "@/components/ui/Chip";
import { PitchLines } from "@/components/ui/PitchLines";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import Link from "next/link";
import { orgSlug } from "@/lib/orgs";

export function PortfolioHeader({ athlete }: { athlete: Athlete }) {
  return (
    <section className="relative overflow-hidden bg-ink text-white">
      <PitchLines className="pointer-events-none absolute inset-0 h-full w-full text-white/[0.07]" />
      <div className="container-page relative flex flex-col gap-5 py-8 sm:flex-row sm:items-end md:py-12">
        <Avatar name={fullName(athlete)} size="xl" />
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {athlete.verified ? (
              <VerifiedBadge />
            ) : (
              <Chip tone="dark">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                ID not yet verified
              </Chip>
            )}
            {athlete.sports.map((s) => (
              <Chip key={s.sport} tone="dark">
                {SPORT_CONFIG[s.sport].label}
              </Chip>
            ))}
          </div>
          <h1 className="text-4xl font-extrabold leading-none sm:text-5xl">
            {fullName(athlete)}
          </h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/80">
            <span>Age {athlete.age}</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {athlete.sector}, {athlete.district}
            </span>
            {athlete.affiliations.length > 0 && (
              <span>
                {athlete.affiliations.map((n, i) => (
                  <span key={n}>
                    {i > 0 && ", "}
                    <Link
                      href={`/orgs/${orgSlug(n)}`}
                      className="underline decoration-white/40 hover:decoration-white"
                    >
                      {n}
                    </Link>
                  </span>
                ))}
              </span>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
