import { Ruler, School } from 'lucide-react';
import type { Athlete } from '@/lib/types';
import { PortfolioHeader } from '@/components/athlete/PortfolioHeader';
import { SportTabs } from '@/components/athlete/SportTabs';
import { MilestoneTimeline } from '@/components/athlete/MilestoneTimeline';
import { ActionBar, ShortlistButton } from '@/components/athlete/ActionBar';
import { RoleGate } from '@/components/session/RoleGate';
import { AthleteStatsSection } from '@/components/rankings/AthleteStatsSection';

/** The full portfolio layout for a profile loaded from the API. */
export function AthletePortfolio({ athlete: a }: { athlete: Athlete }) {
  const location = [a.sector, a.district].filter(Boolean).join(', ');

  return (
    <>
      <PortfolioHeader athlete={a} />
      <div className="container-page grid gap-8 py-6 pb-32 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-8">
          <SportTabs athlete={a} />
          <AthleteStatsSection slug={a.slug} />
          <section aria-labelledby="milestones-heading">
            <h2 id="milestones-heading" className="mb-4 text-xl font-bold">
              Milestones
            </h2>
            <MilestoneTimeline milestones={a.milestones} />
          </section>
        </div>

        <aside className="space-y-4">
          {a.bio && (
            <section className="panel p-4">
              <h2 className="mb-2 text-lg font-bold">About</h2>
              <p className="text-sm leading-relaxed">{a.bio}</p>
            </section>
          )}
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
                <dd className="text-right font-semibold">{location}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-mute">
              Contact details are private. {a.selfManaged
                ? 'This athlete reviews contact requests directly.'
                : 'Contact requests require approval before messaging opens.'}
            </p>
          </section>
        </aside>
      </div>
      <RoleGate allow={['SCOUT', 'ORG_ADMIN']}>
        <ActionBar athlete={a} />
      </RoleGate>
      <RoleGate allow={['COACH']}>
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white p-3 lg:left-[var(--sidebar-w,0px)]">
          <ShortlistButton athlete={a} />
        </div>
      </RoleGate>
    </>
  );
}
