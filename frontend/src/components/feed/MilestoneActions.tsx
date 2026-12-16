'use client';

import { useState } from 'react';
import { Heart, MessageCircle, Send } from 'lucide-react';
import { getConversations, sendMessage, type ConversationSummary } from '@/lib/api-messaging';
import { addMilestoneComment, getMilestoneComments, likeMilestone, type MilestoneComment, type MilestonePost } from '@/lib/api-public';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';

export function MilestoneActions({ milestone, token }: { milestone: MilestonePost['milestone']; token: string }) {
  const [reaction, setReaction] = useState({ liked: milestone.liked, likes: milestone.likes });
  const [likeBusy, setLikeBusy] = useState(false);
  const [count, setCount] = useState(milestone.comments);
  const [comments, setComments] = useState<MilestoneComment[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentBusy, setCommentBusy] = useState(false);
  const [body, setBody] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [conversations, setConversations] = useState<ConversationSummary[] | null>(null);
  const [recipient, setRecipient] = useState('');
  const [shareBusy, setShareBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const id = milestone.id;

  async function toggleLike() {
    setLikeBusy(true);
    setError('');
    try {
      setReaction((await likeMilestone(token, id, !reaction.liked)).data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update your like.');
    } finally {
      setLikeBusy(false);
    }
  }

  async function loadComments(before?: string) {
    setCommentBusy(true);
    setError('');
    try {
      const result = await getMilestoneComments(token, id, before);
      setComments((current) => before ? [...current, ...result.data] : result.data);
      setNext(result.next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load comments.');
    } finally {
      setCommentBusy(false);
    }
  }

  async function postComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!body.trim() || commentBusy) return;
    setCommentBusy(true);
    setError('');
    try {
      const { data } = await addMilestoneComment(token, id, body.trim());
      setComments((current) => [data, ...current]);
      setBody('');
      setCount((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not post your comment.');
    } finally {
      setCommentBusy(false);
    }
  }

  async function toggleShare() {
    setShareOpen(!shareOpen);
    setNotice('');
    if (shareOpen) return;
    setConversations(null);
    setRecipient('');
    setError('');
    try {
      setConversations((await getConversations(token)).filter((item) => !item.closed));
    } catch (cause) {
      setConversations([]);
      setError(cause instanceof Error ? cause.message : 'Could not load conversations.');
    }
  }

  async function share(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recipient || shareBusy) return;
    setShareBusy(true);
    setError('');
    try {
      await sendMessage(token, recipient, { body: `${milestone.title}\n\nMilestone: /feed/milestones/${id}` });
      setShareOpen(false);
      setNotice('Milestone shared in Messages.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not share the milestone.');
    } finally {
      setShareBusy(false);
    }
  }

  return (
    <div className="space-y-3 border-t border-line pt-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={reaction.liked} disabled={likeBusy} onClick={() => void toggleLike()} className={buttonClass(reaction.liked ? 'sun' : 'outline', 'sm')}>
          <Heart className="size-4" aria-hidden="true" /> {reaction.liked ? 'Liked' : 'Like'} · {reaction.likes}
        </button>
        <button type="button" aria-expanded={commentsOpen} disabled={commentBusy} onClick={() => { setCommentsOpen(!commentsOpen); if (!commentsOpen) void loadComments(); }} className={buttonClass('outline', 'sm')}>
          <MessageCircle className="size-4" aria-hidden="true" /> Comments · {count}
        </button>
        <button type="button" aria-expanded={shareOpen} disabled={shareBusy || (shareOpen && conversations === null)} onClick={() => void toggleShare()} className={buttonClass('outline', 'sm')}>
          <Send className="size-4" aria-hidden="true" /> Share in Messages
        </button>
      </div>
      {commentsOpen && (
        <div className="space-y-3">
          <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => void postComment(event)}>
            <label className="label flex-1">Comment
              <textarea className="field" rows={2} value={body} maxLength={1000} onChange={(event) => setBody(event.target.value)} required />
            </label>
            <button type="submit" disabled={commentBusy || !body.trim()} className={buttonClass('primary', 'sm')}>Post comment</button>
          </form>
          {commentBusy && <p role="status" className="text-sm text-mute">Updating comments…</p>}
          {comments.length > 0 && (
            <ul className="divide-y divide-line">
              {comments.map((comment) => (
                <li key={comment.id} className="flex gap-2.5 py-2 text-sm">
                  <Avatar name={comment.author} src={comment.authorAvatarUrl} size="xs" className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{comment.author} <span className="font-normal text-mute">· {formatDate(comment.createdAt, true)}</span></p>
                    <p className="whitespace-pre-wrap break-words">{comment.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {next && <button type="button" disabled={commentBusy} onClick={() => void loadComments(next)} className={buttonClass('outline', 'sm')}>Older comments</button>}
        </div>
      )}
      {shareOpen && (
        <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => void share(event)}>
          {conversations === null ? <p role="status" className="text-sm text-mute">Loading conversations…</p>
            : conversations.length === 0 ? <p className="text-sm text-mute">You have no open conversations.</p>
              : <>
                <label className="label flex-1">Conversation
                  <select className="field" value={recipient} onChange={(event) => setRecipient(event.target.value)} required>
                    <option value="">Choose a conversation</option>
                    {conversations.map((item) => <option key={item.id} value={item.id}>{item.with.name} · {item.athlete.name}</option>)}
                  </select>
                </label>
                <button type="submit" disabled={shareBusy || !recipient} className={buttonClass('primary', 'sm')}>{shareBusy ? 'Sending…' : 'Send milestone'}</button>
              </>}
        </form>
      )}
      {notice && <p role="status" className="text-sm text-pitch-dark">{notice}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
