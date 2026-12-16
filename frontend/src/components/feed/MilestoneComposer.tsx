'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AtSign, Building2, Clapperboard, Globe2, ImagePlus, Link2, Loader2, Plus, Send, Trophy, UserRound, X } from 'lucide-react';
import { getMyAthleteProfiles } from '@/lib/api';
import { findMilestoneMentions, publishMilestone, type MilestoneMention, type MilestonePost } from '@/lib/api-public';
import { useSession } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import type { AthleteProfile, SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { cn, fullName } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { DatePicker, localDateString } from '@/components/ui/DatePicker';
import { SelectField } from '@/components/ui/SelectField';

const TITLE_MAX = 120;
const STORY_MAX = 1500;
const MAX_TAGS = 10;
const MAX_LINKS = 5;
const TITLE_IDEAS = ['First goal for the club', 'Player of the match', 'Selected for the squad', 'New personal best', 'Tournament winners'];

type MediaKind = 'cover' | 'video';
const MEDIA = {
  cover: { label: 'Photo', accept: ['.jpg', '.jpeg', '.png', '.webp'], limitMb: 5, icon: ImagePlus },
  video: { label: 'Video', accept: ['.mp4', '.webm'], limitMb: 25, icon: Clapperboard },
} as const;

/** A chosen file with a local preview address, or a link to media hosted elsewhere. */
type Media = { file: File; preview: string } | { url: string } | null;

/**
 * The feed's "share a milestone" prompt. It opens a dialog where a family (or a self-managed athlete) posts an
 * achievement for one of their published athlete profiles, with an optional photo or video, links and tags.
 */
export function MilestoneComposer({ token, athlete, onPublished }: {
  token: string;
  /** Post for this athlete only (their portfolio page); otherwise the person picks one of their athletes. */
  athlete?: AthleteProfile;
  onPublished?: (item: MilestonePost) => void;
}) {
  const { user } = useSession();
  const [open, setOpen] = useState<false | { focus?: MediaKind | 'tags' }>(false);
  const prompt = athlete ? `Share a milestone for ${athlete.firstName}: a goal, a call-up, a new best…` : 'Share a milestone: a goal, a call-up, a new personal best…';

  return (
    <section className="panel p-3 sm:p-4" aria-label="Share a milestone">
      <div className="flex items-center gap-3">
        <Avatar name={user?.name ?? 'You'} src={user?.avatarUrl} size="nav" />
        <button type="button" onClick={() => setOpen({})}
          className="min-h-[44px] flex-1 rounded-full border border-line bg-chalk px-4 text-left text-sm text-mute transition-colors hover:border-pitch/40 hover:bg-white">
          {prompt}
        </button>
      </div>
      <div className="mt-3 flex gap-1 border-t border-line/70 pt-2">
        <ComposerShortcut icon={ImagePlus} label="Photo" tint="text-pitch" onClick={() => setOpen({ focus: 'cover' })} />
        <ComposerShortcut icon={Clapperboard} label="Video" tint="text-lake" onClick={() => setOpen({ focus: 'video' })} />
        <ComposerShortcut icon={AtSign} label="Tag" tint="text-amber-600" onClick={() => setOpen({ focus: 'tags' })} />
      </div>
      {open && (
        <MilestoneDialog
          token={token}
          athlete={athlete}
          focus={open.focus}
          stayOnPage={Boolean(onPublished)}
          onClose={() => setOpen(false)}
          onPublished={(item) => { setOpen(false); onPublished?.(item); }}
        />
      )}
    </section>
  );
}

function ComposerShortcut({ icon: Icon, label, tint, onClick }: { icon: typeof ImagePlus; label: string; tint: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg text-sm font-semibold text-ink/80 hover:bg-chalk">
      <Icon className={cn('size-4', tint)} aria-hidden="true" />{label}
    </button>
  );
}

function MilestoneDialog({ token, athlete, focus, stayOnPage, onClose, onPublished }: {
  token: string;
  athlete?: AthleteProfile;
  focus?: MediaKind | 'tags';
  stayOnPage: boolean;
  onClose: () => void;
  onPublished: (item: MilestonePost) => void;
}) {
  const router = useRouter();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [profiles, setProfiles] = useState<AthleteProfile[] | null>(athlete ? [athlete] : null);
  const [loadError, setLoadError] = useState('');
  const [slug, setSlug] = useState(athlete?.slug ?? '');
  const [title, setTitle] = useState('');
  const [sport, setSport] = useState<SportKey | ''>(athlete?.sports[0]?.sport ?? '');
  const [achievedOn, setAchievedOn] = useState(() => localDateString());
  const [story, setStory] = useState('');
  const [cover, setCover] = useState<Media>(null);
  const [video, setVideo] = useState<Media>(null);
  const [tags, setTags] = useState<MilestoneMention[]>([]);
  const [links, setLinks] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const selected = profiles?.find((profile) => profile.slug === slug) ?? null;
  const dirty = Boolean(title.trim() || story.trim() || cover || video || tags.length || links.some((link) => link.trim()));
  const canPublish = Boolean(slug && title.trim() && sport && achievedOn) && !busy;

  useEffect(() => {
    if (athlete) return;
    let active = true;
    getMyAthleteProfiles(token).then((items) => {
      if (!active) return;
      const published = items.filter((item) => item.published);
      setProfiles(published);
      if (published.length === 1) {
        setSlug(published[0].slug);
        setSport(published[0].sports[0]?.sport ?? '');
      }
    }).catch(() => { if (active) setLoadError('Your athlete profiles could not be loaded. Close this and try again.'); });
    return () => { active = false; };
  }, [athlete, token]);

  // Local previews hold the file in memory until released.
  const previews = useRef<string[]>([]);
  useEffect(() => {
    previews.current = [cover, video].flatMap((media) => (media && 'preview' in media ? [media.preview] : []));
  }, [cover, video]);
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const requestClose = useCallback(() => {
    if (busy) return;
    if (dirty) setConfirmingDiscard(true);
    else onClose();
  }, [busy, dirty, onClose]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      // A calendar or list opened from a field handles its own Escape.
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open], [role="listbox"]')) {
        event.preventDefault();
        if (confirmingDiscard) setConfirmingDiscard(false);
        else requestClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = [...dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea, [tabindex]:not([tabindex="-1"])')]
        .filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmingDiscard, requestClose]);

  useEffect(() => {
    const target = focus ? dialogRef.current?.querySelector<HTMLElement>(`[data-focus="${focus}"]`) : null;
    (target ?? dialogRef.current?.querySelector<HTMLElement>('[data-focus="title"]') ?? dialogRef.current)?.focus();
    if (target) target.scrollIntoView({ block: 'center' });
  }, [focus, profiles]);

  function chooseAthlete(profile: AthleteProfile) {
    setSlug(profile.slug);
    if (!sport || !profile.sports.some((entry) => entry.sport === sport)) setSport(profile.sports[0]?.sport ?? '');
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canPublish) return;
    const form = new FormData();
    form.append('title', title.trim());
    form.append('sport', sport);
    form.append('achievedOn', achievedOn);
    if (story.trim()) form.append('body', story.trim());
    links.map((link) => link.trim()).filter(Boolean).forEach((link, index) => form.append(`links[${index}]`, link));
    tags.forEach(({ kind, id }, index) => {
      form.append(`mentions[${index}][kind]`, kind);
      form.append(`mentions[${index}][id]`, id);
    });
    for (const [kind, media] of [['cover', cover], ['video', video]] as const) {
      if (media && 'file' in media) form.append(`${kind}File`, media.file);
      else if (media?.url.trim()) form.append(`${kind}Url`, media.url.trim());
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await publishMilestone(token, slug, form);
      onPublished(data);
      if (!stayOnPage) router.push(`/feed/milestones/${data.milestone.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The milestone could not be published. Try again.');
      dialogRef.current?.querySelector('[data-error]')?.scrollIntoView({ block: 'nearest' });
    } finally {
      setBusy(false);
    }
  }

  const sportOptions = (() => {
    const own = selected?.sports.map((entry) => entry.sport) ?? [];
    const rest = (Object.keys(SPORT_CONFIG) as SportKey[]).filter((key) => !own.includes(key));
    return [...own, ...rest].map((key) => ({ value: key, label: own.includes(key) ? `${SPORT_CONFIG[key].label} · plays` : SPORT_CONFIG[key].label }));
  })();

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <button type="button" aria-label="Close" tabIndex={-1} className="absolute inset-0 bg-ink/60 backdrop-blur-[2px]" onClick={requestClose} />
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
        className="relative flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl outline-none sm:rounded-3xl">
        <header className="flex shrink-0 items-start gap-3 border-b border-line/70 px-5 py-4 sm:px-6">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pitch-soft text-pitch" aria-hidden="true"><Trophy className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-extrabold sm:text-xl">Share a milestone</h2>
            <p className="text-sm text-mute">Celebrate an achievement with clubs, coaches and scouts on Vanguard.</p>
          </div>
          <button type="button" onClick={requestClose} className="grid size-10 shrink-0 place-items-center rounded-full text-mute hover:bg-chalk hover:text-ink" aria-label="Close">
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>

        {!profiles ? (
          <div className="grid min-h-60 place-items-center p-8 text-sm" role={loadError ? 'alert' : 'status'}>
            {loadError ? <p className="text-danger">{loadError}</p> : <p className="inline-flex items-center gap-2 text-mute"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading your athletes…</p>}
          </div>
        ) : profiles.length === 0 ? (
          <div className="p-8 text-center">
            <UserRound className="mx-auto size-10 text-line" aria-hidden="true" />
            <p className="mt-3 font-semibold">No published athlete profile yet</p>
            <p className="mt-1 text-sm text-mute">Milestones are shared from an athlete&apos;s profile. Publish a profile first, then come back here.</p>
          </div>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
              <fieldset>
                <legend className="text-xs font-bold uppercase tracking-wider text-mute">Who is this about?</legend>
                <div role="radiogroup" className="mt-2 flex flex-wrap gap-2">
                  {profiles.map((profile) => {
                    const checked = profile.slug === slug;
                    return (
                      <button key={profile.slug} type="button" role="radio" aria-checked={checked} onClick={() => chooseAthlete(profile)} disabled={profiles.length === 1}
                        className={cn('flex min-h-[52px] items-center gap-2.5 rounded-2xl border px-3 py-2 text-left transition-colors disabled:cursor-default',
                          checked ? 'border-pitch bg-pitch-soft ring-2 ring-pitch/20' : 'border-line hover:border-pitch/40 hover:bg-chalk')}>
                        <Avatar name={fullName(profile)} size="sm" />
                        <span>
                          <span className="block text-sm font-bold">{fullName(profile)}</span>
                          <span className="block text-xs text-mute">{profile.sports.map((entry) => SPORT_CONFIG[entry.sport].label).join(' · ') || 'No sport yet'}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor={`${titleId}-title`} className="text-xs font-bold uppercase tracking-wider text-mute">What happened?</label>
                  <span className={cn('text-xs tabular-nums', title.length > TITLE_MAX - 10 ? 'text-danger' : 'text-mute')}>{title.length}/{TITLE_MAX}</span>
                </div>
                <input id={`${titleId}-title`} data-focus="title" value={title} maxLength={TITLE_MAX} required onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Scored a hat-trick in the district final"
                  className="mt-2 w-full rounded-2xl border border-line bg-white px-4 py-3 text-lg font-bold placeholder:font-medium placeholder:text-mute/70 focus:border-pitch focus:outline-none focus:ring-4 focus:ring-pitch/10" />
                {!title && (
                  <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Title ideas">
                    {TITLE_IDEAS.map((idea) => (
                      <button key={idea} type="button" onClick={() => setTitle(idea)} className="rounded-full bg-chalk px-3 py-1 text-xs font-semibold text-ink/75 ring-1 ring-line hover:bg-pitch-soft hover:text-pitch-dark">{idea}</button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField id={`${titleId}-sport`} label="Sport" value={sport} onValueChange={setSport} options={sportOptions} placeholder="Choose a sport" required />
                <div>
                  <label htmlFor={`${titleId}-date`} className="label">Date achieved</label>
                  <DatePicker id={`${titleId}-date`} label="Date achieved" value={achievedOn} onChange={setAchievedOn} max={localDateString()} required />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor={`${titleId}-story`} className="label">The story <span className="font-normal text-mute">(optional)</span></label>
                  <span className="text-xs tabular-nums text-mute">{story.length}/{STORY_MAX}</span>
                </div>
                <textarea id={`${titleId}-story`} className="field min-h-28 resize-y" rows={4} maxLength={STORY_MAX} value={story} onChange={(event) => setStory(event.target.value)}
                  placeholder="How it happened, who helped, what comes next…" />
              </div>

              <div>
                <p className="label">Photo and video <span className="font-normal text-mute">(optional)</span></p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <MediaPicker kind="cover" media={cover} onChange={setCover} />
                  <MediaPicker kind="video" media={video} onChange={setVideo} />
                </div>
              </div>

              <TagPicker token={token} tags={tags} onChange={setTags} />

              <div>
                <p className="label">Links <span className="font-normal text-mute">(optional, up to {MAX_LINKS})</span></p>
                <ul className="space-y-2">
                  {links.map((link, index) => (
                    <li key={index} className="flex items-center gap-2">
                      <div className="relative min-w-0 flex-1">
                        <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden="true" />
                        <input type="url" className="field pl-9" placeholder="https://news-site.rw/article" aria-label={`Link ${index + 1}`} value={link}
                          onChange={(event) => setLinks(links.map((current, position) => (position === index ? event.target.value : current)))} />
                      </div>
                      <button type="button" onClick={() => setLinks(links.filter((_, position) => position !== index))} className="grid size-11 shrink-0 place-items-center rounded-xl text-mute hover:bg-chalk hover:text-danger" aria-label={`Remove link ${index + 1}`}>
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
                {links.length < MAX_LINKS && (
                  <button type="button" onClick={() => setLinks([...links, ''])} className="mt-2 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-pitch-dark hover:bg-pitch-soft">
                    <Plus className="size-4" aria-hidden="true" />Add a link
                  </button>
                )}
              </div>

              {error && <p role="alert" data-error className="rounded-xl bg-red-50 p-3 text-sm text-danger">{error}</p>}
            </div>

            <footer className="shrink-0 border-t border-line/70 bg-white px-5 py-3 sm:px-6">
              {confirmingDiscard ? (
                <div className="flex flex-wrap items-center justify-between gap-3" role="alertdialog" aria-label="Discard this milestone?">
                  <p className="text-sm font-semibold">Discard this milestone? What you wrote will be lost.</p>
                  <div className="flex gap-2">
                    <button type="button" autoFocus onClick={() => setConfirmingDiscard(false)} className={buttonClass('outline', 'md')}>Keep editing</button>
                    <button type="button" onClick={onClose} className={buttonClass('danger', 'md')}>Discard</button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="inline-flex items-center gap-1.5 text-xs text-mute"><Globe2 className="size-3.5 shrink-0" aria-hidden="true" />Everyone signed in can see this. Tagged accounts are notified.</p>
                  <div className="flex gap-2">
                    <button type="button" onClick={requestClose} className={buttonClass('ghost', 'md')} disabled={busy}>Cancel</button>
                    <button type="submit" disabled={!canPublish} className={buttonClass('primary', 'md', 'min-w-32')}>
                      {busy ? <><Loader2 className="size-4 animate-spin" aria-hidden="true" />Publishing…</> : <><Send className="size-4" aria-hidden="true" />Publish</>}
                    </button>
                  </div>
                </div>
              )}
            </footer>
          </form>
        )}
      </div>
    </div>
  );
}

/** A drop zone for one photo or video, with a preview, and a link field for media hosted elsewhere. */
function MediaPicker({ kind, media, onChange }: { kind: MediaKind; media: Media; onChange: (media: Media) => void }) {
  const config = MEDIA[kind];
  const Icon = config.icon;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  function replace(next: Media) {
    if (media && 'preview' in media) URL.revokeObjectURL(media.preview);
    onChange(next);
  }

  function choose(file?: File) {
    if (!file) return;
    const supported = config.accept.some((extension) => file.name.toLowerCase().endsWith(extension));
    if (!supported) {
      setError(`Choose a ${config.accept.join(', ').replaceAll('.', '')} file.`);
      return;
    }
    if (file.size > config.limitMb * 1024 * 1024) {
      setError(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${config.limitMb} MB.`);
      return;
    }
    setError('');
    replace({ file, preview: URL.createObjectURL(file) });
  }

  if (media && 'file' in media) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-line bg-ink">
        {kind === 'cover'
          // eslint-disable-next-line @next/next/no-img-element -- a local preview of a file that has not been uploaded yet
          ? <img src={media.preview} alt="Selected photo preview" className="aspect-video w-full object-cover" />
          : <video src={media.preview} className="aspect-video w-full object-cover" muted controls preload="metadata" aria-label="Selected video preview" />}
        <div className="flex items-center justify-between gap-2 bg-white px-3 py-2">
          <p className="min-w-0 truncate text-xs text-mute" title={media.file.name}>{media.file.name} · {(media.file.size / 1024 / 1024).toFixed(1)} MB</p>
          <button type="button" onClick={() => replace(null)} className="shrink-0 text-xs font-semibold text-danger hover:underline">Remove</button>
        </div>
      </div>
    );
  }

  const usingLink = media !== null && 'url' in media;

  return (
    <div className="space-y-2">
      {usingLink ? (
        <div className="rounded-2xl border border-line p-3">
          <label className="text-sm font-semibold" htmlFor={`media-url-${kind}`}>{config.label} link</label>
          <input id={`media-url-${kind}`} type="url" className="field mt-1" placeholder="https://" value={media.url} autoFocus onChange={(event) => onChange({ url: event.target.value })} />
          <button type="button" onClick={() => onChange(null)} className="mt-2 text-xs font-semibold text-pitch-dark hover:underline">Upload a file instead</button>
        </div>
      ) : (
        <>
          <button type="button" data-focus={kind} onClick={() => inputRef.current?.click()}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files[0]); }}
            className={cn('flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors',
              dragging ? 'border-pitch bg-pitch-soft' : 'border-line hover:border-pitch/50 hover:bg-chalk')}>
            <span className={cn('grid size-10 place-items-center rounded-full', kind === 'cover' ? 'bg-pitch-soft text-pitch' : 'bg-lake/10 text-lake')}><Icon className="size-5" aria-hidden="true" /></span>
            <span className="text-sm font-bold">Add a {config.label.toLowerCase()}</span>
            <span className="text-xs text-mute">Drop it here or browse · up to {config.limitMb} MB</span>
          </button>
          <input ref={inputRef} type="file" accept={config.accept.join(',')} className="sr-only" tabIndex={-1} aria-hidden="true"
            onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ''; }} />
          <button type="button" onClick={() => { setError(''); onChange({ url: '' }); }} className="text-xs font-semibold text-pitch-dark hover:underline">Or paste a link to a {config.label.toLowerCase()}</button>
        </>
      )}
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
}

/** Finds people and clubs to tag as the person types, with arrow-key navigation through the suggestions. */
function TagPicker({ token, tags, onChange }: { token: string; tags: MilestoneMention[]; onChange: (tags: MilestoneMention[]) => void }) {
  const id = useId();
  const [text, setText] = useState('');
  const [results, setResults] = useState<{ query: string; items: MilestoneMention[] } | null>(null);
  const [searchError, setSearchError] = useState('');
  const [highlighted, setHighlighted] = useState(0);
  const query = text.trim().replace(/^@/, '').trim();
  const suggestions = results && results.query === query
    ? results.items.filter((item) => !tags.some((tag) => tag.kind === item.kind && tag.id === item.id))
    : [];
  const showList = query.length >= 2 && suggestions.length > 0;

  useEffect(() => {
    if (query.length < 2) return;
    let active = true;
    const timer = window.setTimeout(() => {
      findMilestoneMentions(token, query)
        .then(({ data }) => { if (active) { setResults({ query, items: data }); setHighlighted(0); } })
        .catch(() => { if (active) setSearchError('Search is not available right now.'); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, token]);

  function add(tag: MilestoneMention) {
    onChange([...tags, tag]);
    setText('');
    setResults(null);
  }

  return (
    <div>
      <label htmlFor={`${id}-tag`} className="label">Tag people or clubs <span className="font-normal text-mute">(optional, up to {MAX_TAGS})</span></label>
      {tags.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li key={`${tag.kind}:${tag.id}`} className="inline-flex items-center gap-1 rounded-full bg-pitch-soft py-1 pl-1 pr-1.5 text-sm font-semibold text-pitch-dark">
              <Avatar name={tag.name} size="xs" />
              {tag.name}
              <button type="button" onClick={() => onChange(tags.filter((current) => current !== tag))} className="grid size-6 place-items-center rounded-full hover:bg-pitch/15" aria-label={`Remove ${tag.name}`}>
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <AtSign className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden="true" />
        <input id={`${id}-tag`} data-focus="tags" className="field pl-9" placeholder={tags.length >= MAX_TAGS ? 'Tag limit reached' : 'Type a name, e.g. coach or club'}
          value={text} maxLength={81} disabled={tags.length >= MAX_TAGS} autoComplete="off"
          role="combobox" aria-expanded={showList} aria-controls={`${id}-list`} aria-autocomplete="list"
          aria-activedescendant={showList ? `${id}-option-${highlighted}` : undefined}
          onChange={(event) => { setText(event.target.value); setSearchError(''); }}
          onKeyDown={(event) => {
            if (!showList) return;
            if (event.key === 'ArrowDown') { event.preventDefault(); setHighlighted((highlighted + 1) % suggestions.length); }
            if (event.key === 'ArrowUp') { event.preventDefault(); setHighlighted((highlighted - 1 + suggestions.length) % suggestions.length); }
            if (event.key === 'Enter') { event.preventDefault(); add(suggestions[Math.min(highlighted, suggestions.length - 1)]); }
            if (event.key === 'Escape') { event.preventDefault(); setText(''); }
          }} />
        {showList && (
          <ul id={`${id}-list`} role="listbox" className="absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-auto rounded-xl border border-line bg-white py-1 shadow-xl">
            {suggestions.map((tag, index) => (
              <li key={`${tag.kind}:${tag.id}`} id={`${id}-option-${index}`} role="option" aria-selected={index === highlighted}
                onMouseDown={(event) => { event.preventDefault(); add(tag); }} onMouseEnter={() => setHighlighted(index)}
                className={cn('flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm', index === highlighted && 'bg-pitch-soft')}>
                <Avatar name={tag.name} size="sm" />
                <span className="min-w-0 flex-1 truncate font-semibold">{tag.name}</span>
                <span className="inline-flex items-center gap-1 text-xs text-mute">
                  {tag.kind === 'person' ? <UserRound className="size-3.5" aria-hidden="true" /> : <Building2 className="size-3.5" aria-hidden="true" />}
                  {tag.kind === 'person' ? 'Person' : 'Club'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {searchError && <p role="alert" className="mt-1 text-xs text-danger">{searchError}</p>}
      {query.length >= 2 && results?.query === query && suggestions.length === 0 && !searchError && (
        <p className="mt-1 text-xs text-mute">Nobody matching &ldquo;{query}&rdquo;.</p>
      )}
    </div>
  );
}
