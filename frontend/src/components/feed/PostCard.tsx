'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Heart, MessageCircle, Play, Trophy } from 'lucide-react';
import type { Post } from '@/lib/types';
import { SPORT_CONFIG } from '@/lib/sports';
import { cn, formatDate } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { Chip } from '@/components/ui/Chip';

export function PostCard({ post }: { post: Post }) {
  const [liked, setLiked] = useState(false);
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState(post.comments);
  const [draft, setDraft] = useState('');

  return (
    <article className="panel p-4">
      <header className="flex items-center gap-3">
        <Avatar name={post.authorName} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">
            {post.athleteSlug ? <Link href={`/athletes/${post.athleteSlug}`} className="hover:underline">{post.authorName}</Link> : post.authorName}
          </p>
          <p className="text-xs text-mute">{post.authorRole}, <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time></p>
        </div>
        {post.type === 'MILESTONE' && <Chip tone="sun"><Trophy className="h-3.5 w-3.5" aria-hidden="true" />Milestone</Chip>}
        {post.type === 'ANNOUNCEMENT' && <Chip tone="green">Announcement</Chip>}
      </header>

      <p className="mt-3 leading-relaxed">{post.body}</p>

      {post.hasVideo && (
        <div className="mt-3 flex aspect-video items-center justify-center rounded-xl bg-ink text-white">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sun text-ink"><Play className="h-5 w-5 translate-x-0.5" aria-hidden="true" /></span>
        </div>
      )}
      {post.sport && <p className="mt-3 text-xs text-mute">{SPORT_CONFIG[post.sport].label}</p>}

      <div className="mt-3 flex gap-2 border-t border-line pt-2">
        <button type="button" aria-pressed={liked} onClick={() => setLiked((l) => !l)} className={cn('inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm font-medium hover:bg-pitch-soft', liked && 'text-danger')}>
          <Heart className={cn('h-4 w-4', liked && 'fill-current')} aria-hidden="true" />
          {post.likes + (liked ? 1 : 0)} <span className="sr-only">likes</span>
        </button>
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm font-medium hover:bg-pitch-soft">
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          {comments.length} <span className="sr-only">comments</span>
        </button>
      </div>

      {open && (
        <div className="mt-2 space-y-3">
          {comments.map((c) => (
            <p key={c.id} className="rounded-lg bg-chalk p-2.5 text-sm"><span className="font-semibold">{c.author}: </span>{c.body}</p>
          ))}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              setComments((c) => [...c, { id: `local-${c.length}`, author: 'You', body: draft.trim() }]); // POST /posts/:id/comments
              setDraft('');
            }}
          >
            <label htmlFor={`c-${post.id}`} className="sr-only">Write a comment</label>
            <input id={`c-${post.id}`} className="field" placeholder="Write a comment" value={draft} onChange={(e) => setDraft(e.target.value)} />
            <button type="submit" className="min-h-[44px] rounded-lg bg-pitch px-4 text-sm font-semibold text-white">Post</button>
          </form>
        </div>
      )}
    </article>
  );
}
