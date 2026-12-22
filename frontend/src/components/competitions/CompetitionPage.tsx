'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, Medal } from 'lucide-react';
import { addTeam, candidateMatches, competitionTeamHistory, createSeason, generateSchedule, getCompetition, recordTieBreaker, removeTeam, setMatchInSeason, storeAward, type CompetitionDetail } from '@/lib/api-competitions';
import { getPublicOrganizations } from '@/lib/api-public';
import { AuthApiError } from '@/lib/auth';
import type { Org } from '@/lib/orgs';
import { useSession } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/layout/PageHeader';

const STAT_LABEL: Record<string, string> = { goals: 'Goals', points: 'Points', kills: 'Kills' };
const FORM_STYLE = { W: 'bg-pitch text-white', D: 'bg-sun-soft text-ink', L: 'bg-danger text-white' } as const;

/** A competition's table, results and top scorers, plus the organiser's tools. */
export function CompetitionPage({ slug, initialSeason }: { slug: string; initialSeason?: string }) {
  const { accessToken, ready } = useSession();
  const [seasonId, setSeasonId] = useState(initialSeason);
  const [state, setState] = useState<{ key: string; competition: CompetitionDetail; canManage: boolean } | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [reload, setReload] = useState(0);
  const key = `${slug}:${seasonId ?? ''}:${reload}`;

  useEffect(() => {
    if (!ready) return;
    let active = true;
    getCompetition(slug, accessToken, seasonId)
      .then(result => { if (active) setState({ key, ...result }); })
      .catch(cause => {
        if (active) setFailure({ key, message: cause instanceof AuthApiError && cause.status === 404 ? 'This competition does not exist.' : 'Could not load the competition.' });
      });
    return () => { active = false; };
  }, [slug, accessToken, ready, seasonId, key]);

  const refresh = useCallback(() => setReload(n => n + 1), []);
  const failed = failure?.key === key ? failure.message : '';
  // Keep showing the last data while a refresh loads, so the page does not flash.
  const current = state;

  if (failed) return <div className="container-page py-10"><p role="alert" className="panel p-6 text-danger">{failed}</p></div>;
  if (!current) return <div className="container-page py-10 text-mute" role="status">Loading competition…</div>;
  const { competition, canManage } = current;
  const season = competition.season;

  return (
    <div className="container-page space-y-6 py-8">
      <Link href="/competitions" className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-pitch-dark hover:underline"><ArrowLeft className="size-4" aria-hidden="true" />All competitions</Link>
      <PageHeader
        icon={Medal}
        title={competition.name}
        description={[competition.formatLabel, SPORT_CONFIG[competition.sport]?.label, competition.ageGroup, `run by ${competition.organization.name}`].filter(Boolean).join(' · ')}
        actions={competition.seasons.length > 1 ? (
          <div>
            <label htmlFor="season-select" className="sr-only">Season</label>
            <select id="season-select" className="field w-40" value={season?.id ?? ''} onChange={event => setSeasonId(event.target.value)}>
              {competition.seasons.map(s => <option key={s.id} value={s.id}>{s.name}{s.division ? ` · ${s.division}` : ''}</option>)}
            </select>
          </div>
        ) : undefined}
      />
      {competition.description && <p className="max-w-3xl text-sm">{competition.description}</p>}

      {!season && <div className="panel p-8 text-center text-mute">No season yet.</div>}

      {season && (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            <section aria-labelledby="table-title" className="panel overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <caption id="table-title" className="px-5 pt-4 text-left text-lg font-bold">
                  Table · {season.name}
                  <span className="block text-xs font-normal text-mute">{season.pointsForWin} points for a win, {season.pointsForDraw} for a draw. Finalized matches only.</span>
                </caption>
                <thead>
                  <tr className="border-b border-line text-right text-mute">
                    <th scope="col" className="px-3 py-2 text-left font-medium">#</th>
                    <th scope="col" className="py-2 text-left font-medium">Team</th>
                    {['P', 'W', 'D', 'L', 'GF', 'GA', 'GD', 'Pts'].map(h => <th key={h} scope="col" className="px-2 py-2 font-medium">{h}</th>)}
                    <th scope="col" className="px-3 py-2 text-left font-medium">Form</th>
                  </tr>
                </thead>
                <tbody>
                  {season.standings.map(row => (
                    <tr key={row.organization.slug} className="border-b border-line/60 text-right tabular-nums last:border-0">
                      <td className="px-3 py-2 text-left">{row.position}</td>
                      <th scope="row" className="py-2 text-left font-semibold"><Link href={`/orgs/${row.organization.slug}`} className="hover:underline">{row.organization.name}</Link></th>
                      {[row.played, row.won, row.drawn, row.lost, row.for, row.against, row.difference, row.points].map((value, i) => (
                        <td key={i} className={`px-2 py-2 ${i === 7 ? 'font-bold' : ''}`}>{i === 6 && value > 0 ? `+${value}` : value}</td>
                      ))}
                      <td className="px-3 py-2">
                        <span className="flex gap-1">{row.form.map((result, i) => <span key={i} className={`flex size-5 items-center justify-center rounded text-[10px] font-bold ${FORM_STYLE[result]}`}>{result}</span>)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {season.standings.length === 0 && <p className="px-5 pb-4 text-sm text-mute">No teams yet.</p>}
            </section>

            <section aria-labelledby="matches-title" className="panel p-5">
              <h2 id="matches-title" className="text-lg font-bold">Fixtures and results</h2>
              {season.matches.length === 0 && <p className="mt-2 text-sm text-mute">No matches in this season yet.</p>}
              <ul className="mt-3 divide-y divide-line/60">
                {season.matches.map(match => {
                  const body = (
                    <>
                      <span className="w-20 shrink-0 text-xs text-mute">{match.startsAt ? formatDate(match.startsAt) : ''}</span>
                      <span className="flex-1 text-right font-medium">{match.home}</span>
                      <span className="w-16 text-center font-bold tabular-nums">{match.homeScore !== null ? `${match.homeScore}–${match.awayScore}` : match.status === 'LIVE' ? 'Live' : 'vs'}</span>
                      <span className="flex-1 font-medium">{match.away}</span>
                      {canManage && <ManageMatchButton token={accessToken} seasonId={season.id} eventId={match.id} counts onDone={refresh} />}
                    </>
                  );
                  return (
                    <li key={match.id}>
                      {match.hasMatchCentre
                        ? <Link href={`/matches/${match.id}`} className="flex min-h-[44px] items-center gap-3 rounded-lg px-2 text-sm hover:bg-pitch-soft">{body}</Link>
                        : <div className="flex min-h-[44px] items-center gap-3 px-2 text-sm">{body}</div>}
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>

          <aside className="space-y-6">
            {season.topScorers.stat && (
              <section aria-labelledby="scorers-title" className="panel p-5">
                <h2 id="scorers-title" className="text-lg font-bold">Top scorers</h2>
                <p className="text-xs text-mute">{STAT_LABEL[season.topScorers.stat] ?? season.topScorers.stat}. Minors appear with their last initial.</p>
                {season.topScorers.players.length === 0 && <p className="mt-2 text-sm text-mute">No scorers yet.</p>}
                <ol className="mt-3 space-y-2 text-sm">
                  {season.topScorers.players.map((player, index) => (
                    <li key={player.slug} className="flex items-center gap-2">
                      <span className="w-5 text-mute">{index + 1}</span>
                      <span className="flex-1 font-medium">{player.name}</span>
                      <span className="text-xs text-mute">{player.games} {player.games === 1 ? 'match' : 'matches'}</span>
                      <span className="w-8 text-right font-bold tabular-nums">{player.total}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {canManage && accessToken && <ManagePanel token={accessToken} competition={competition} onChanged={refresh} />}
          </aside>
        </div>
      )}
      {season && <SeasonExtras key={season.id} competition={competition} token={canManage ? accessToken : null} onChanged={refresh} />}
      {!season && canManage && accessToken && <ManagePanel token={accessToken} competition={competition} onChanged={refresh} />}
    </div>
  );
}

function SeasonExtras({ competition, token, onChanged }: { competition: CompetitionDetail; token: string | null; onChanged: () => void }) {
  const season = competition.season!;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<Awaited<ReturnType<typeof competitionTeamHistory>>>();
  const [historyError, setHistoryError] = useState('');
  const [team, setTeam] = useState('');
  const knockout = competition.format !== 'LEAGUE';
  const rounds = [...new Set(season.fixtures.map(fixture => fixture.round))];

  useEffect(() => {
    if (!team) return;
    let active = true;
    competitionTeamHistory(competition.slug, team)
      .then(rows => { if (active) setHistory(rows); })
      .catch(() => { if (active) setHistoryError('Could not load team history.'); });
    return () => { active = false; };
  }, [competition.slug, team]);

  async function save(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await action(); onChanged(); }
    catch (cause) { setError(cause instanceof AuthApiError ? cause.message : 'Could not save. Try again.'); }
    finally { setBusy(false); }
  }

  return <div className="grid items-start gap-5 lg:grid-cols-2">
    <section className="panel space-y-3 p-5">
      <h2 className="text-lg font-bold">{knockout ? 'Knockout bracket' : 'Fixture schedule'}</h2>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {rounds.length === 0 && <p className="text-sm text-mute">No schedule has been generated.</p>}
      {token && rounds.length === 0 && <div className="space-y-2">
        <p className="text-sm text-mute">Set a kickoff and venue to schedule the pairings. Generating fixtures locks the team list. Attach match events to record results.</p>
        <form className="grid gap-2" onSubmit={event => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void save(() => generateSchedule(token, season.id, {
            first_kickoff: String(form.get('kickoff') || '') || undefined,
            venue: String(form.get('venue') || '') || undefined,
            round_interval_days: Number(form.get('interval')),
          }));
        }}>
          <label className="label">First kickoff (Kigali time)<input className="field" type="datetime-local" name="kickoff" /></label>
          <label className="label">Fixture venue<input className="field" name="venue" maxLength={120} /></label>
          <label className="label">Days between rounds<input className="field" name="interval" type="number" min={1} max={30} defaultValue={7} required /></label>
          <button disabled={busy || season.teams.length < 2} className={buttonClass('primary', 'sm')}>Generate {knockout ? 'bracket' : 'fixtures'}</button>
        </form>
      </div>}
      <div className="grid gap-3 sm:grid-cols-2">
        {rounds.map(round => <div key={round} className="rounded-xl border border-line p-3">
          <h3 className="text-sm font-bold">{knockout && round === rounds.at(-1) ? 'Final' : `Round ${round}`}</h3>
          <ul className="divide-y divide-line text-sm">
            {season.fixtures.filter(fixture => fixture.round === round).map(fixture => <li key={fixture.id} className="space-y-1 py-2">
              <p className="font-medium">{fixture.home ?? `Winner of fixture ${fixture.homeFrom}`} vs {fixture.away ?? (fixture.bye ? 'Bye' : `Winner of fixture ${fixture.awayFrom}`)}</p>
              {fixture.startsAt && <p className="text-xs text-mute">{formatDate(fixture.startsAt, true)}{fixture.homeScore !== null && ` · ${fixture.homeScore}–${fixture.awayScore}`}</p>}
              {fixture.venue && <p className="text-xs text-mute">{fixture.venue}</p>}
              {knockout && <p className="text-xs text-mute">Fixture {fixture.id}{fixture.winner ? ` · ${fixture.winner} ${round === rounds.at(-1) ? 'wins the competition' : 'advances'}` : fixture.tied ? ' · Tiebreak required' : ''}</p>}
              {fixture.hasMatchCentre && <Link className="text-xs font-semibold text-pitch-dark underline" href={`/matches/${fixture.eventId}`}>Match centre</Link>}
              {token && knockout && fixture.tied && <form className="flex gap-2" onSubmit={event => {
                event.preventDefault();
                const winner = Number(new FormData(event.currentTarget).get('winner'));
                void save(() => recordTieBreaker(token, season.id, fixture, winner));
              }}>
                <select name="winner" aria-label="Tiebreak winner" className="field" required defaultValue="">
                  <option value="" disabled>Advancing team</option>
                  <option value={fixture.homeId ?? ''}>{fixture.home}</option>
                  <option value={fixture.awayId ?? ''}>{fixture.away}</option>
                </select>
                <button className={buttonClass('outline', 'sm')} disabled={busy}>Save</button>
              </form>}
            </li>)}
          </ul>
        </div>)}
      </div>
    </section>
    <div className="space-y-5">
      <section className="panel space-y-3 p-5">
        <h2 className="text-lg font-bold">Player rankings</h2>
        <p className="text-sm text-mute">Average rating from finalized competition matches.</p>
        {season.rankings.length === 0 && <p className="text-sm text-mute">No rated performances yet.</p>}
        <ol className="list-decimal pl-5 text-sm">
          {season.rankings.map(player => <li key={player.slug} className="py-1">{player.name} · {player.rating.toFixed(1)}/10 · {player.games} played</li>)}
        </ol>
      </section>
      <section className="panel space-y-3 p-5">
        <h2 className="text-lg font-bold">Season awards</h2>
        {season.awards.length === 0 && <p className="text-sm text-mute">No awards recorded.</p>}
        <ul className="text-sm">{season.awards.map(award => <li key={award.label}><strong>{award.label}</strong> · {award.name}</li>)}</ul>
        {token && !!season.awardCandidates?.length && <form className="grid gap-2" onSubmit={event => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void save(() => storeAward(token, season.id, String(form.get('label')), String(form.get('athlete'))));
        }}>
          <label className="label">Award name<input name="label" className="field" required maxLength={80} /></label>
          <label className="label">Recipient<select name="athlete" className="field" required>
            {season.awardCandidates.map(player => <option key={player.slug} value={player.slug}>{player.name}</option>)}
          </select></label>
          <button className={buttonClass('outline', 'sm')} disabled={busy}>Save award</button>
        </form>}
      </section>
      <section className="panel space-y-3 p-5">
        <h2 className="text-lg font-bold">Team history</h2>
        <label className="label">Team<select className="field" value={team} onChange={event => {
          setTeam(event.target.value);
          setHistory(undefined);
          setHistoryError('');
        }}>
          <option value="">Choose a team</option>
          {season.teams.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}
        </select></label>
        {team && !history && !historyError && <p role="status" className="text-sm text-mute">Loading team history…</p>}
        {historyError && <p role="alert" className="text-sm text-danger">{historyError}</p>}
        {history && <ul className="divide-y divide-line text-sm">{history.map(row => <li key={row.seasonId} className="py-2">
          <strong>{row.season}</strong> · {row.standing.played} played · {row.standing.won} W, {row.standing.drawn} D, {row.standing.lost} L · {row.standing.points} pts
        </li>)}</ul>}
      </section>
    </div>
  </div>;
}

function ManageMatchButton({ token, seasonId, eventId, counts, onDone }: { token: string | null; seasonId: string; eventId: string; counts: boolean; onDone: () => void }) {
  if (!token) return null;
  return (
    <button
      type="button"
      onClick={event => {
        event.preventDefault();
        if (counts && !window.confirm('Stop counting this match for the table?')) return;
        void setMatchInSeason(token, seasonId, eventId, !counts).then(onDone);
      }}
      className="shrink-0 px-2 text-xs font-semibold text-mute hover:text-danger"
    >
      {counts ? 'Remove' : 'Add'}
    </button>
  );
}

/** Organiser tools: seasons, teams, and which matches count. */
function ManagePanel({ token, competition, onChanged }: { token: string; competition: CompetitionDetail; onChanged: () => void }) {
  const season = competition.season;
  const [organizations, setOrganizations] = useState<Org[]>([]);
  const [candidates, setCandidates] = useState<{ key: string; items: { id: string; startsAt: string | null; home: string; away: string }[] } | null>(null);
  const [error, setError] = useState('');
  const [parentSeason, setParentSeason] = useState('');
  const teamsKey = season ? `${season.id}:${season.teams.map(t => t.slug).join(',')}:${season.matches.length}` : '';

  useEffect(() => {
    let active = true;
    getPublicOrganizations().then(orgs => { if (active) setOrganizations(orgs ?? []); }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!season) return;
    let active = true;
    candidateMatches(token, season.id).then(items => { if (active) setCandidates({ key: teamsKey, items }); }).catch(() => undefined);
    return () => { active = false; };
  }, [token, season, teamsKey]);

  async function run(action: () => Promise<unknown>) {
    setError('');
    try { await action(); onChanged(); } catch (cause) { setError(cause instanceof AuthApiError ? cause.message : 'Could not save. Try again.'); }
  }

  function submitSeason(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(() => createSeason(token, competition.slug, {
      name: String(form.get('name')).trim(),
      starts_on: String(form.get('starts_on') || ''),
      ends_on: String(form.get('ends_on') ?? '') || undefined,
      parent_season_id: String(form.get('parent_season_id') || '') || undefined,
      division: String(form.get('division') || '').trim() || undefined,
    }));
  }

  const available = organizations.filter(org => !season?.teams.some(team => team.slug === org.slug));

  return (
    <section aria-labelledby="manage-title" className="panel space-y-5 p-5">
      <h2 id="manage-title" className="text-lg font-bold">Manage</h2>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <form onSubmit={submitSeason} className="space-y-2" aria-label="New season">
        <p className="text-sm font-semibold">New season</p>
        <label htmlFor="season-name" className="sr-only">Season name</label>
        <input id="season-name" name="name" className="field" maxLength={40} required placeholder="2027" />
        <label className="label">Parent season for a new division<select name="parent_season_id" className="field" value={parentSeason} onChange={event => setParentSeason(event.target.value)}>
          <option value="">Standalone season</option>
          {competition.seasons.filter(item => !item.parentSeasonId).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        {parentSeason && <label className="label">Age division<input name="division" className="field" maxLength={20} placeholder="U17" required /></label>}
        {!parentSeason && <div className="grid grid-cols-2 gap-2">
          <div><label htmlFor="season-start" className="text-xs text-mute">Starts</label><input id="season-start" name="starts_on" type="date" className="field" required /></div>
          <div><label htmlFor="season-end" className="text-xs text-mute">Ends</label><input id="season-end" name="ends_on" type="date" className="field" /></div>
        </div>}
        <button className={buttonClass('outline', 'sm')}>Add season</button>
      </form>

      {season && (
        <>
          <div>
            <p className="text-sm font-semibold">Teams in {season.name}</p>
            <ul className="mt-2 space-y-1 text-sm">
              {season.teams.map(team => (
                <li key={team.slug} className="flex items-center justify-between">
                  {team.name}
                  {season.fixtures.length === 0 && <button type="button" onClick={() => void run(() => removeTeam(token, season.id, team.slug))} className="min-h-[36px] px-2 text-xs font-semibold text-danger hover:underline">Remove</button>}
                </li>
              ))}
            </ul>
            {season.fixtures.length === 0 && <form className="mt-2 flex gap-2" onSubmit={event => {
              event.preventDefault();
              const organization = String(new FormData(event.currentTarget).get('organization') ?? '');
              if (organization) void run(() => addTeam(token, season.id, organization));
            }}>
              <label htmlFor="team-select" className="sr-only">Team to add</label>
              <select id="team-select" name="organization" className="field">
                {available.map(org => <option key={org.slug} value={org.slug}>{org.name}</option>)}
              </select>
              <button className={buttonClass('outline', 'sm')}>Add</button>
            </form>}
          </div>

          <div>
            <p className="text-sm font-semibold">Matches that could count</p>
            <p className="text-xs text-mute">{SPORT_CONFIG[competition.sport]?.label} matches between two of the teams, in the season&apos;s dates.</p>
            {candidates?.key === teamsKey && candidates.items.length === 0 && <p className="mt-2 text-sm text-mute">None right now.</p>}
            <ul className="mt-2 space-y-1 text-sm">
              {candidates?.key === teamsKey && candidates.items.map(match => (
                <li key={match.id} className="flex items-center gap-2">
                  <span className="flex-1">{match.startsAt ? `${formatDate(match.startsAt)} · ` : ''}{match.home} vs {match.away}</span>
                  <ManageMatchButton token={token} seasonId={season.id} eventId={match.id} counts={false} onDone={onChanged} />
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}
