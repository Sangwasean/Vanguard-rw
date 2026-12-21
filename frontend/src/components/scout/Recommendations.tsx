'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Lightbulb } from 'lucide-react';
import { getRecommendations, type Recommendation } from '@/lib/api-saved-searches';
import { canViewTalent, useSession } from '@/lib/session';
import { positionLabel, SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { PageHeader } from '@/components/layout/PageHeader';

/** Athletes recommended from the scout's shortlist, pipeline and saved searches, each with its reasons. */
export function Recommendations() {
  const { apiUser, accessToken, ready } = useSession();
  const allowed = canViewTalent(apiUser);
  const [items, setItems] = useState<Recommendation[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!accessToken || !allowed) return;
    let active = true;
    getRecommendations(accessToken)
      .then(data => { if (active) setItems(data); })
      .catch(() => { if (active) setError('Could not load recommendations.'); });
    return () => { active = false; };
  }, [accessToken, allowed]);

  if (!ready) return <div className="container-page py-10 text-mute" role="status">Loading your account…</div>;
  if (!accessToken || !allowed) {
    return (
      <div className="container-page py-10">
        <div className="panel mx-auto max-w-xl p-6">
          <h1 className="text-2xl font-extrabold">Recommendations are for verified scouts, coaches and clubs</h1>
          <Link href="/scout" className={buttonClass('primary', 'md', 'mt-5')}>Go to discovery</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <PageHeader
        icon={Lightbulb}
        title="Recommended for you"
        description="Athletes you are not following yet, picked by clear rules: similar to your shortlist and pipeline, matching your saved searches, in form in verified matches, ID verified, or rated highly by their coach."
        actions={<Link href="/scout" className={buttonClass('outline', 'md')}>Discover</Link>}
      />
      {error && <p role="alert" className="text-danger">{error}</p>}
      {!items && !error && <p role="status" className="text-mute">Finding athletes…</p>}
      {items?.length === 0 && (
        <div className="panel p-8 text-center">
          <p className="font-semibold">No recommendations yet.</p>
          <p className="mt-1 text-sm text-mute">Shortlist a few athletes or save a search, and we&apos;ll suggest similar ones.</p>
        </div>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items?.map(({ athlete, reasons, score }) => (
          <li key={athlete.id} className="panel flex flex-col p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Link href={`/athletes/${athlete.slug}`} className="text-lg font-bold hover:underline">{athlete.firstName} {athlete.lastName}</Link>
                <p className="text-sm text-mute">
                  {[athlete.sport && SPORT_CONFIG[athlete.sport]?.label, athlete.sport && athlete.position && positionLabel(athlete.sport, athlete.position), `${athlete.age} yrs`, athlete.district].filter(Boolean).join(' · ')}
                </p>
              </div>
              <span className="rounded-lg bg-pitch-soft px-2 py-1 text-sm font-bold text-pitch-dark" title="Recommendation score">{score}</span>
            </div>
            <ul className="mt-3 space-y-1.5 text-sm">
              {reasons.map(reason => (
                <li key={reason} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-pitch-dark" aria-hidden="true" />{reason}</li>
              ))}
            </ul>
            <Link href={`/athletes/${athlete.slug}`} className={buttonClass('outline', 'sm', 'mt-4 self-start')}>View portfolio</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
