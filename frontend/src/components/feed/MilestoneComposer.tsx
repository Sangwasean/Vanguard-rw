'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getMyAthleteProfiles } from '@/lib/api';
import { findMilestoneMentions, publishMilestone, type MilestoneMention, type MilestonePost } from '@/lib/api-public';
import { SPORT_CONFIG } from '@/lib/sports';
import type { AthleteProfile } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { fullName } from '@/lib/utils';

export function MilestoneComposer({ token, athlete, onPublished }: {
  token: string;
  athlete?: AthleteProfile;
  onPublished?: (item: MilestonePost) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section className="panel p-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={buttonClass('primary', 'md')}>
        {open ? 'Close milestone form' : 'Create milestone'}
      </button>
      {open && <MilestoneForm token={token} athlete={athlete} onPublished={(item) => { setOpen(false); onPublished?.(item); }} stayOnPage={Boolean(onPublished)} />}
    </section>
  );
}

function MilestoneForm({ token, athlete, onPublished, stayOnPage }: {
  token: string;
  athlete?: AthleteProfile;
  onPublished: (item: MilestonePost) => void;
  stayOnPage: boolean;
}) {
  const router = useRouter();
  const [profiles, setProfiles] = useState<AthleteProfile[] | null>(athlete ? [athlete] : null);
  const [slug, setSlug] = useState(athlete?.slug ?? '');
  const [tags, setTags] = useState<MilestoneMention[]>([]);
  const [mention, setMention] = useState('');
  const [suggestions, setSuggestions] = useState<MilestoneMention[]>([]);
  const [searchError, setSearchError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cover, setCover] = useState<File | null>(null);
  const [video, setVideo] = useState<File | null>(null);

  useEffect(() => {
    if (athlete) return;
    let active = true;
    getMyAthleteProfiles(token).then((items) => {
      if (!active) return;
      const published = items.filter((item) => item.published);
      setProfiles(published);
      setSlug(published.length === 1 ? published[0].slug : '');
    }).catch(() => { if (active) setError('Could not load your athlete profiles.'); });
    return () => { active = false; };
  }, [athlete, token]);

  const query = mention.trim().replace(/^@/, '').trim();
  useEffect(() => {
    if (query.length < 2) return;
    let active = true;
    const timer = window.setTimeout(() => {
      findMilestoneMentions(token, query).then(({ data }) => { if (active) setSuggestions(data); })
        .catch(() => { if (active) setSearchError('Could not search for tags.'); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, token]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!slug || busy) return;
    const form = new FormData(event.currentTarget);
    const links = String(form.get('links') ?? '').split(/\r?\n/).map((link) => link.trim()).filter(Boolean);
    form.delete('links');
    links.forEach((link, index) => form.append(`links[${index}]`, link));
    tags.forEach(({ kind, id }, index) => {
      form.append(`mentions[${index}][kind]`, kind);
      form.append(`mentions[${index}][id]`, id);
    });
    if (cover) form.append('coverFile', cover);
    if (video) form.append('videoFile', video);
    setBusy(true);
    setError('');
    try {
      const { data } = await publishMilestone(token, slug, form);
      onPublished(data);
      if (!stayOnPage) router.push(`/feed/milestones/${data.milestone.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not publish the milestone.');
    } finally {
      setBusy(false);
    }
  }

  if (!profiles) return <p role={error ? 'alert' : 'status'} className="mt-3 text-sm">{error || 'Loading your profiles…'}</p>;
  if (!profiles.length) return <p className="mt-3 text-sm">Publish an athlete profile to share a milestone.</p>;

  return (
    <form className="mt-4 space-y-3" onSubmit={(event) => void submit(event)}>
      {profiles.length > 1 && (
        <label className="label">Athlete
          <select className="field" value={slug} onChange={(event) => setSlug(event.target.value)} required>
            <option value="">Choose an athlete</option>
            {profiles.map((profile) => <option key={profile.slug} value={profile.slug}>{fullName(profile)}</option>)}
          </select>
        </label>
      )}
      <label className="label">Milestone title<input className="field" name="title" maxLength={120} required /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="label">Sport
          <select className="field" name="sport" defaultValue={athlete?.sports[0]?.sport ?? ''} required>
            <option value="">Choose a sport</option>
            {Object.entries(SPORT_CONFIG).map(([key, sport]) => <option key={key} value={key}>{sport.label}</option>)}
          </select>
        </label>
        <label className="label">Date achieved<input className="field" name="achievedOn" type="date" required /></label>
      </div>
      <label className="label">Details<textarea className="field" name="body" maxLength={1500} rows={3} /></label>
      <label className="label">Tag people or organisations
        <input className="field" placeholder="@Name" value={mention} maxLength={81} disabled={tags.length >= 10}
          onChange={(event) => { setMention(event.target.value); setSuggestions([]); setSearchError(''); }} />
      </label>
      {searchError && <p role="alert" className="text-sm text-danger">{searchError}</p>}
      {query.length >= 2 && suggestions.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {suggestions.map((tag) => (
            <li key={`${tag.kind}:${tag.id}`}>
              <button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-chalk" disabled={tags.some((current) => current.kind === tag.kind && current.id === tag.id)}
                onClick={() => { setTags([...tags, tag]); setMention(''); setSuggestions([]); }}>
                @{tag.name} <span className="text-mute">· {tag.kind === 'person' ? 'Person' : 'Organisation'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {tags.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {tags.map((tag) => <li key={`${tag.kind}:${tag.id}`}><button type="button" className={buttonClass('outline', 'sm')}
            aria-label={`Remove tag ${tag.name}`} onClick={() => setTags(tags.filter((current) => current !== tag))}>@{tag.name} ×</button></li>)}
        </ul>
      )}
      <label className="label">Links <span className="font-normal text-mute">(up to 5, one per line)</span><textarea className="field" name="links" rows={2} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <MediaInput label="Cover image" name="coverUrl" accept=".jpg,.jpeg,.png,.webp" limit={5} file={cover} onFile={setCover} />
        <MediaInput label="Video" name="videoUrl" accept=".mp4,.webm" limit={25} file={video} onFile={setVideo} />
      </div>
      <p className="text-sm text-mute">Everyone signed in to Vanguard can see this post. Tagged accounts will be notified.</p>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button type="submit" className={buttonClass('primary', 'md')} disabled={!slug || busy}>
        {busy ? 'Publishing…' : 'Publish to feed'}
      </button>
    </form>
  );
}

function MediaInput({ label, name, accept, limit, file, onFile }: {
  label: string; name: string; accept: string; limit: number; file: File | null; onFile: (file: File | null) => void;
}) {
  const [error, setError] = useState('');

  function choose(candidate?: File) {
    if (!candidate) return;
    if (candidate.size > limit * 1024 * 1024 || !accept.split(',').some((ext) => candidate.name.toLowerCase().endsWith(ext))) {
      setError(`Choose a supported file up to ${limit} MB.`);
      return;
    }
    setError('');
    onFile(candidate);
  }

  return (
    <div className="space-y-2">
      <label className="block cursor-pointer rounded-lg border border-dashed border-line p-3 text-sm hover:bg-chalk"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => { event.preventDefault(); choose(event.dataTransfer.files[0]); }}>
        <span className="font-semibold">{label}</span>
        <span className="ml-1">Drop a file or browse</span>
        <input type="file" accept={accept} className="sr-only" onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ''; }} />
        <span className="mt-1 block text-xs text-mute">{accept.replaceAll('.', '').replaceAll(',', ', ')} · up to {limit} MB</span>
      </label>
      {file ? <p className="break-all text-sm">{file.name} <button type="button" className="font-semibold underline" onClick={() => { onFile(null); setError(''); }}>Remove</button></p>
        : <label className="label">Or enter a {label.toLowerCase()} URL<input className="field" name={name} type="url" placeholder="https://" /></label>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
