'use client';

import { useEffect, useState } from 'react';
import { BadgeCheck, Check, X } from 'lucide-react';
import { confirmAthleteClaim, declineAthleteClaim, getAthleteClaims, type AthleteClaim } from '@/lib/api-registrars';
import { AuthApiError } from '@/lib/auth';
import { useSession } from '@/lib/session';
import { SPORT_CONFIG, positionLabel } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { ChoiceGroup } from '@/components/ui/ChoiceGroup';
import { Section } from '@/components/dashboard/parts';

/**
 * Profiles a club registrar entered for this family. Nothing is visible to scouts until the family checks the details
 * and confirms; declining deletes the record. Renders nothing when there is nothing to confirm.
 */
export function AthleteClaimsPanel({ token }: { token: string }) {
  const { apiUser, setAccessToken } = useSession();
  const [claims, setClaims] = useState<AthleteClaim[] | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    getAthleteClaims(token)
      .then((list) => { if (active) setClaims(list); })
      .catch(() => { if (active) setClaims([]); });
    return () => { active = false; };
  }, [token, reload]);

  if (!claims || claims.length === 0) return null;

  async function afterChange(roleMayHaveChanged: boolean) {
    if (roleMayHaveChanged && !apiUser?.account_type) {
      try { await setAccessToken(token); } catch { /* the dashboard still updates on the next load */ }
    }
    setReload((n) => n + 1);
  }

  return (
    <Section
      id="athlete-claims"
      icon={BadgeCheck}
      title={claims.length === 1 ? 'A club added your athlete' : `${claims.length} clubs added your athletes`}
      description="Check the details a club registrar entered. Nothing is visible to scouts until you confirm."
      className="border-sun ring-1 ring-sun/40"
    >
      <ul className="space-y-4">
        {claims.map((claim) => (
          <ClaimItem key={claim.slug} claim={claim} token={token} onDone={afterChange} />
        ))}
      </ul>
    </Section>
  );
}

function ClaimItem({ claim, token, onDone }: { claim: AthleteClaim; token: string; onDone: (roleMayHaveChanged: boolean) => void }) {
  const [relationship, setRelationship] = useState<'parent' | 'legal_guardian' | ''>('');
  const [publish, setPublish] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  async function confirm() {
    if (claim.isMinor && !relationship) {
      setFailure('Choose your relationship to the athlete.');
      return;
    }
    setBusy(true);
    setFailure('');
    try {
      await confirmAthleteClaim(token, claim.slug, { publish, ...(relationship ? { guardianRelationship: relationship } : {}) });
      onDone(true);
    } catch (cause) {
      setFailure(cause instanceof AuthApiError ? cause.message : 'Could not confirm. Try again.');
      setBusy(false);
    }
  }

  async function decline() {
    if (!window.confirm(`Decline and delete the details ${claim.organization?.name ?? 'the club'} entered for ${claim.firstName}?`)) return;
    setBusy(true);
    try {
      await declineAthleteClaim(token, claim.slug);
      onDone(false);
    } catch {
      setFailure('Could not decline. Try again.');
      setBusy(false);
    }
  }

  return (
    <li className="rounded-xl border border-line p-4">
      <p className="text-sm text-mute">
        {claim.organization?.name ?? 'A club'}{claim.registrarName ? ` (registrar ${claim.registrarName})` : ''}
        {claim.createdAt ? ` · ${formatDate(claim.createdAt)}` : ''}
      </p>
      <p className="mt-1 text-lg font-bold">{claim.firstName} {claim.lastName}</p>
      <p className="text-sm text-mute">Born {formatDate(claim.dateOfBirth)} · Age {claim.age} · {[claim.sector, claim.district].filter(Boolean).join(', ')}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {claim.sports.map((sport) => (
          <li key={sport.sport} className="rounded-full bg-pitch-soft px-2.5 py-0.5 text-xs font-semibold text-pitch-dark">
            {SPORT_CONFIG[sport.sport].label}{sport.position ? `, ${positionLabel(sport.sport, sport.position)}` : ''}{sport.isPrimary ? ' · main' : ''}
          </li>
        ))}
      </ul>
      {claim.milestones.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-sm text-mute">
          {claim.milestones.map((milestone) => <li key={milestone.title + milestone.achievedOn}>{milestone.title} ({formatDate(milestone.achievedOn)})</li>)}
        </ul>
      )}

      {claim.isMinor && (
        <div className="mt-4">
          <ChoiceGroup
            id={`claim-rel-${claim.slug}`}
            name={`claim-rel-${claim.slug}`}
            label="Your relationship to the athlete"
            options={[{ value: 'parent', label: 'Parent' }, { value: 'legal_guardian', label: 'Legal guardian' }]}
            value={relationship}
            onChange={(value) => setRelationship(value as 'parent' | 'legal_guardian')}
          />
        </div>
      )}
      <label className="mt-3 flex min-h-11 items-center gap-3 text-sm font-medium">
        <input type="checkbox" className="size-5 accent-pitch" checked={publish} onChange={(event) => setPublish(event.target.checked)} />
        Publish now so approved scouts and clubs can find {claim.firstName}
      </label>

      {failure && <p role="alert" className="mt-2 text-sm text-danger">{failure}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => void confirm()} className={buttonClass('primary', 'sm')}>
          <Check className="size-4" aria-hidden="true" />{busy ? 'Saving…' : 'Confirm details'}
        </button>
        <button type="button" disabled={busy} onClick={() => void decline()} className={buttonClass('outline', 'sm')}>
          <X className="size-4" aria-hidden="true" />Decline
        </button>
      </div>
    </li>
  );
}
