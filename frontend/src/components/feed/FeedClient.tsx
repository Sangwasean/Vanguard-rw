'use client';

import { useRef, useState } from 'react';
import { Video } from 'lucide-react';
import type { Post } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { PostCard } from './PostCard';

export function FeedClient({ initial }: { initial: Post[] }) {
  const [posts, setPosts] = useState(initial);
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() && !file) return;
    // Real flow: upload video with POST /media/upload-signature, then POST /posts
    setPosts((p) => [
      {
        id: `local-${Date.now()}`, authorName: 'You', authorRole: 'Member', type: file ? 'MEDIA' : 'TEXT',
        body: text.trim() || 'Shared a video.', hasVideo: !!file, likes: 0, comments: [], createdAt: new Date().toISOString(),
      },
      ...p,
    ]);
    setText('');
    setFile(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <form onSubmit={publish} className="panel p-4">
        <label htmlFor="post-text" className="label">Share an update</label>
        <textarea id="post-text" rows={3} className="field py-2" placeholder="Share a result, a clip or an announcement" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <input ref={fileRef} id="post-video" type="file" accept="video/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <label htmlFor="post-video" className={buttonClass('outline', 'sm', 'cursor-pointer')}>
              <Video className="h-4 w-4" aria-hidden="true" />
              {file ? 'Change video' : 'Add video'}
            </label>
            {file && <span className="ml-2 text-xs text-mute">{file.name}</span>}
          </div>
          <button type="submit" className={buttonClass('primary', 'md')}>Post</button>
        </div>
        <p className="mt-2 text-xs text-mute">Keep clips under 90 seconds so they load quickly on mobile data.</p>
      </form>
      {posts.map((p) => <PostCard key={p.id} post={p} />)}
    </div>
  );
}
