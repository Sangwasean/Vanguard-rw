'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, Target, TrendingDown, TrendingUp } from 'lucide-react';
import { EVALUATION_ATTRIBUTES } from '@/lib/api-evaluations';
import { addGoal, createPlan, getDevelopment, updateGoal, updatePlan, type Development, type DevelopmentGoal, type DevelopmentPlan, type GoalStatus } from '@/lib/api-development';
import { AuthApiError } from '@/lib/auth';
import { useSession } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Empty, ProgressBar, Section } from '@/components/dashboard/parts';
import { PageHeader } from '@/components/layout/PageHeader';
import { LineChart } from '@/components/ui/LineChart';

const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const numberFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
const GOAL_STATUS_LABEL: Record<GoalStatus, string> = { OPEN: 'In progress', ACHIEVED: 'Achieved', MISSED: 'Missed' };

/** An athlete's development over time, for the family and the athlete's club. */
export function DevelopmentDashboard({ slug }: { slug: string }) {
  const { accessToken, ready } = useSession();
  const [sport, setSport] = useState<SportKey | undefined>();
  const [state, setState] = useState<{ key: string; development: Development; canManage: boolean } | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string; forbidden: boolean } | null>(null);
  const key = `${slug}:${sport ?? ''}:${accessToken ?? ''}`;

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getDevelopment(accessToken, slug, sport)
      .then(result => { if (active) setState({ key, ...result }); })
      .catch(cause => {
        if (!active) return;
        const forbidden = cause instanceof AuthApiError && (cause.status === 403 || cause.status === 404);
        setFailure({ key, forbidden, message: forbidden ? 'Development is shared with the athlete’s family, coaches and registrars only.' : 'Could not load development. Refresh to try again.' });
      });
    return () => { active = false; };
  }, [accessToken, slug, sport, key]);

  if (!ready) return <div className="container-page py-10 text-mute" role="status">Loading your account…</div>;
  if (!accessToken) return <Notice title="Sign in to see development" />;

  const failed = failure?.key === key ? failure : null;
  if (failed) return <Notice title={failed.forbidden ? 'You cannot view this page' : 'Could not load development'} body={failed.message} slug={slug} />;
  const current = state?.key === key ? state : null;
  if (!current) return <div className="container-page py-10 text-mute" role="status">Loading development…</div>;

  const { development, canManage } = current;
  const replacePlan = (plan: DevelopmentPlan) => setState(previous => previous && {
    ...previous,
    development: { ...previous.development, plans: previous.development.plans.some(p => p.id === plan.id) ? previous.development.plans.map(p => p.id === plan.id ? plan : p) : [plan, ...previous.development.plans] },
  });

  return (
    <div className="container-page max-w-5xl space-y-6 py-8">
      <Link href={`/athletes/${slug}`} className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-pitch-dark hover:underline"><ArrowLeft className="size-4" aria-hidden="true" />Back to portfolio</Link>
      <PageHeader
        icon={TrendingUp}
        title="Development"
        description="Match numbers come from finalized game boards; evaluations and plans come from the athlete's coaches."
        actions={development.sports.length > 1 ? (
          <div>
            <label htmlFor="development-sport" className="sr-only">Sport</label>
            <select id="development-sport" className="field w-44" value={development.sport} onChange={event => setSport(event.target.value as SportKey)}>
              {development.sports.map(s => <option key={s} value={s}>{SPORT_CONFIG[s]?.label ?? s}</option>)}
            </select>
          </div>
        ) : undefined}
      />

      <Section id="development-ranking-history" title="Monthly ranking history">
        {!development.rankingHistory?.length ? <Empty>No monthly rankings recorded yet.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr><th>Month</th><th>National rank</th><th>District rank</th><th>Rating</th></tr></thead>
              <tbody>{development.rankingHistory.map(row => <tr key={row.month} className="border-t border-line">
                <td className="py-2">{row.month.slice(0, 7)}</td><td>{row.national_rank}</td><td>{row.district_rank ?? '—'}</td><td>{row.rating}</td>
              </tr>)}</tbody>
            </table>
          </div>
        )}
      </Section>
      <Section id="development-achievements" title="Achievements">
        {!development.achievements?.length ? <Empty>No competition awards or spotlights yet.</Empty> : (
          <ul className="divide-y divide-line text-sm">
            {development.achievements.map((award, index) => <li key={index} className="py-2">
              <Link href={award.href} className="font-semibold hover:underline">{award.title}</Link>
              <p className="text-mute">{award.context}</p>
            </li>)}
          </ul>
        )}
      </Section>
      {development.opportunities && <Section id="development-opportunities" title="Trials and opportunities">
        {development.opportunities.events.length === 0 && development.opportunities.trials.length === 0 && <Empty>No upcoming event invitations or trials.</Empty>}
        <ul className="divide-y divide-line text-sm">
          {development.opportunities.events.map(event => <li key={event.id} className="flex flex-wrap justify-between gap-2 py-2">
            <div><p className="font-semibold">{event.title}</p><p className="text-mute">{formatDate(event.startsAt)} · {event.venue}</p></div>
            <Link href={`/events/${event.id}`} className={buttonClass('outline', 'sm')}>View invitation</Link>
          </li>)}
          {development.opportunities.trials.map(trial => <li key={`trial-${trial.id}`} className="flex flex-wrap justify-between gap-2 py-2">
            <div><p className="font-semibold">{trial.title}</p><p className="text-mute">{formatDate(trial.startsAt)} · {trial.venue} · {trial.status === 'ACCEPTED' ? 'Accepted' : 'Awaiting reply'}</p></div>
            <Link href="/inbox" className={buttonClass('outline', 'sm')}>Open messages</Link>
          </li>)}
        </ul>
      </Section>}

      <Section id="trend-title" title="Match rating" description={development.hasGameBoards ? `Last ${development.ratingTrend.length} of ${development.games} verified matches, out of 10.` : 'This sport has no match game boards yet.'}>
        {development.ratingTrend.length === 0 ? <Empty>No finished matches yet.</Empty> : (
          <>
            <FormSummary form={development.form} />
            <LineChart label="Match rating over time" max={10} points={development.ratingTrend.map(game => ({ label: game.playedAt ? shortDate.format(new Date(game.playedAt)) : '', value: game.rating }))} />
          </>
        )}
      </Section>

      <Section id="evaluation-progress-title" title="Coach evaluations" description="The first score and the latest score for each attribute.">
        {development.evaluations.attributes.length === 0 ? <Empty>No evaluations in this sport yet.</Empty> : (
          <>
            <p className="mb-3 text-sm text-mute">Overall: {development.evaluations.trend.map(point => `${point.overall} (${formatDate(point.date)})`).join(' → ')}</p>
            <ul className="space-y-3">
              {development.evaluations.attributes.map(attribute => (
                <li key={attribute.key}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">{EVALUATION_ATTRIBUTES.find(a => a.key === attribute.key)?.label ?? attribute.key}</span>
                    <span className="tabular-nums">{attribute.first} → <strong>{attribute.latest}</strong>/10{attribute.latest !== attribute.first && <span className={attribute.latest > attribute.first ? 'text-pitch-dark' : 'text-danger'}> ({attribute.latest > attribute.first ? '+' : ''}{attribute.latest - attribute.first})</span>}</span>
                  </div>
                  <ProgressBar pct={attribute.latest * 10} label={`${attribute.key} ${attribute.latest} out of 10`} />
                </li>
              ))}
            </ul>
          </>
        )}
      </Section>

      <Section id="plans-title" icon={Target} title="Development plans" description="Goals linked to a match statistic update from verified matches played since the plan started.">
        {canManage && <PlanForm token={accessToken} slug={slug} sport={development.sport} onCreated={replacePlan} />}
        {development.plans.length === 0 && <Empty>{canManage ? 'No plans yet. Set a focus and add goals.' : 'No development plans yet.'}</Empty>}
        <ul className="space-y-4">
          {development.plans.map(plan => (
            <PlanCard key={plan.id} plan={plan} token={accessToken} canManage={canManage} goalStats={development.goalStats} onChanged={replacePlan} />
          ))}
        </ul>
      </Section>
    </div>
  );
}

function FormSummary({ form }: { form: Development['form'] }) {
  if (form.averageRating === null) return null;
  const Icon = (form.change ?? 0) < 0 ? TrendingDown : TrendingUp;
  return (
    <p className="mb-2 flex flex-wrap items-center gap-2 text-sm">
      <span>Last {form.games} {form.games === 1 ? 'match' : 'matches'}: <strong>{form.averageRating}</strong> average</span>
      {form.change !== null && (
        <span className={`inline-flex items-center gap-1 font-semibold ${form.change < 0 ? 'text-danger' : 'text-pitch-dark'}`}>
          <Icon className="size-4" aria-hidden="true" />{form.change > 0 ? '+' : ''}{form.change} on the {form.games} before
        </span>
      )}
    </p>
  );
}

function PlanCard({ plan, token, canManage, goalStats, onChanged }: { plan: DevelopmentPlan; token: string; canManage: boolean; goalStats: Development['goalStats']; onChanged: (plan: DevelopmentPlan) => void }) {
  const [error, setError] = useState('');
  async function run(action: () => Promise<DevelopmentPlan>) {
    setError('');
    try { onChanged(await action()); } catch (cause) { setError(cause instanceof AuthApiError ? cause.message : 'Could not save. Try again.'); }
  }

  return (
    <li className="rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-bold">{plan.title}</h3>
          <p className="text-sm text-mute">
            {formatDate(plan.startsOn)}{plan.endsOn ? ` – ${formatDate(plan.endsOn)}` : ''} · {plan.author ?? 'Coach'}, {plan.organization} · {plan.gamesSinceStart} {plan.gamesSinceStart === 1 ? 'match' : 'matches'} since the start
          </p>
        </div>
        <span className="rounded-full bg-chalk px-2.5 py-1 text-xs font-semibold">{plan.status === 'ACTIVE' ? 'Active' : plan.status === 'COMPLETED' ? 'Completed' : 'Archived'}</span>
      </div>
      {plan.focus && <p className="mt-2 text-sm">{plan.focus}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      <ul className="mt-3 space-y-3">
        {plan.goals.map(goal => <GoalRow key={goal.id} goal={goal} canManage={canManage} onStatus={status => void run(() => updateGoal(token, goal.id, { status }))} />)}
      </ul>
      {canManage && plan.status === 'ACTIVE' && (
        <>
          <GoalForm goalStats={goalStats} onAdd={input => run(() => addGoal(token, plan.id, input))} />
          <button type="button" onClick={() => void run(() => updatePlan(token, plan.id, { status: 'COMPLETED' }))} className={buttonClass('ghost', 'sm', 'mt-2')}>Mark plan completed</button>
        </>
      )}
    </li>
  );
}

function GoalRow({ goal, canManage, onStatus }: { goal: DevelopmentGoal; canManage: boolean; onStatus: (status: GoalStatus) => void }) {
  return (
    <li className="rounded-lg bg-chalk p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{goal.title}</span>
        <span className={goal.status === 'ACHIEVED' ? 'font-semibold text-pitch-dark' : goal.status === 'MISSED' ? 'font-semibold text-danger' : 'text-mute'}>{GOAL_STATUS_LABEL[goal.status]}</span>
      </div>
      {goal.statKey && goal.targetValue !== null && (
        <>
          <p className="mt-1 text-mute">
            {goal.statLabel}: {goal.baselineValue !== null && <>from {numberFormat.format(goal.baselineValue)} · </>}
            now <strong className="text-ink">{goal.currentValue === null ? '—' : numberFormat.format(goal.currentValue)}</strong> · target {goal.better === 'lower' ? 'at most' : 'at least'} {numberFormat.format(goal.targetValue)}
            {goal.statKey !== 'rating' && !goal.statKey.endsWith('_pct') && ' per game'}
            {goal.targetMet && <span className="font-semibold text-pitch-dark"> · target met</span>}
          </p>
          {goal.progress !== null && <div className="mt-2"><ProgressBar pct={goal.progress} label={`${goal.title}: ${goal.progress}% of the way`} /></div>}
        </>
      )}
      {goal.dueOn && <p className="mt-1 text-xs text-mute">Due {formatDate(goal.dueOn)}</p>}
      {goal.coachComment && <p className="mt-1 italic">&ldquo;{goal.coachComment}&rdquo;</p>}
      {canManage && goal.status === 'OPEN' && (
        <div className="mt-2 flex gap-3">
          <button type="button" onClick={() => onStatus('ACHIEVED')} className="min-h-[36px] font-semibold text-pitch-dark hover:underline">Mark achieved</button>
          <button type="button" onClick={() => onStatus('MISSED')} className="min-h-[36px] font-semibold text-mute hover:underline">Mark missed</button>
        </div>
      )}
    </li>
  );
}

function GoalForm({ goalStats, onAdd }: { goalStats: Development['goalStats']; onAdd: (input: { title: string; stat_key: string | null; target_value: number | null; due_on: string | null }) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [stat, setStat] = useState('');
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={buttonClass('outline', 'sm', 'mt-3')}>Add a goal</button>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const target = String(form.get('target_value') ?? '');
    await onAdd({ title: String(form.get('title')).trim(), stat_key: stat || null, target_value: stat && target ? Number(target) : null, due_on: String(form.get('due_on') ?? '') || null });
    setOpen(false);
    setStat('');
  }

  return (
    <form onSubmit={submit} className="mt-3 grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-2" aria-label="New goal">
      <div className="sm:col-span-2">
        <label htmlFor="goal-title" className="label">Goal</label>
        <input id="goal-title" name="title" className="field" minLength={3} maxLength={160} required placeholder="Complete 85% of passes" />
      </div>
      <div>
        <label htmlFor="goal-stat" className="label">Track a match statistic <span className="font-normal text-mute">(optional)</span></label>
        <select id="goal-stat" className="field" value={stat} onChange={event => setStat(event.target.value)}>
          <option value="">Not linked to a statistic</option>
          {goalStats.map(s => <option key={s.key} value={s.key}>{s.label}{s.better === 'lower' ? ' (lower is better)' : ''}</option>)}
        </select>
      </div>
      {stat && (
        <div>
          <label htmlFor="goal-target" className="label">Target {stat === 'rating' || stat.endsWith('_pct') ? '' : 'per game'}</label>
          <input id="goal-target" name="target_value" type="number" step="0.01" min={0} max={1000} className="field" required />
        </div>
      )}
      <div>
        <label htmlFor="goal-due" className="label">Due <span className="font-normal text-mute">(optional)</span></label>
        <input id="goal-due" name="due_on" type="date" className="field" />
      </div>
      <div className="flex items-end gap-2 sm:col-span-2">
        <button className={buttonClass('primary', 'sm')}>Add goal</button>
        <button type="button" onClick={() => setOpen(false)} className={buttonClass('ghost', 'sm')}>Cancel</button>
      </div>
    </form>
  );
}

function PlanForm({ token, slug, sport, onCreated }: { token: string; slug: string; sport: SportKey; onCreated: (plan: DevelopmentPlan) => void }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const today = new Date().toISOString().slice(0, 10);
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={buttonClass('primary', 'sm', 'mb-4')}>New plan</button>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    try {
      onCreated(await createPlan(token, slug, {
        sport,
        title: String(form.get('title')).trim(),
        focus: String(form.get('focus') ?? '').trim() || undefined,
        starts_on: String(form.get('starts_on')),
        ends_on: String(form.get('ends_on') ?? '') || undefined,
      }));
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : 'Could not save the plan.');
    }
  }

  return (
    <form onSubmit={submit} className="mb-4 grid gap-3 rounded-xl border border-pitch/30 bg-pitch-soft/30 p-4 sm:grid-cols-2" aria-label="New development plan">
      <div className="sm:col-span-2">
        <label htmlFor="plan-title" className="label">Plan</label>
        <input id="plan-title" name="title" className="field" minLength={3} maxLength={120} required placeholder="Become a more complete midfielder" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="plan-focus" className="label">Focus <span className="font-normal text-mute">(optional)</span></label>
        <textarea id="plan-focus" name="focus" rows={2} className="field py-2" maxLength={2000} />
      </div>
      <div>
        <label htmlFor="plan-start" className="label">Starts</label>
        <input id="plan-start" name="starts_on" type="date" className="field" defaultValue={today} required />
      </div>
      <div>
        <label htmlFor="plan-end" className="label">Ends <span className="font-normal text-mute">(optional)</span></label>
        <input id="plan-end" name="ends_on" type="date" className="field" />
      </div>
      {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button className={buttonClass('primary', 'md')}>Save plan</button>
        <button type="button" onClick={() => setOpen(false)} className={buttonClass('ghost', 'md')}>Cancel</button>
      </div>
    </form>
  );
}

function Notice({ title, body, slug }: { title: string; body?: string; slug?: string }) {
  return (
    <div className="container-page py-10">
      <div className="panel mx-auto max-w-xl p-6">
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {body && <p className="mt-2 text-sm text-mute">{body}</p>}
        <Link href={slug ? `/athletes/${slug}` : '/login'} className={buttonClass('primary', 'md', 'mt-5')}>{slug ? 'Back to portfolio' : 'Sign in'}</Link>
      </div>
    </div>
  );
}
