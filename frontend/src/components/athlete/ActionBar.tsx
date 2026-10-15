'use client';

import { useState } from 'react';
import { Bookmark, BookmarkCheck, CalendarPlus, MessageSquarePlus, Share2 } from 'lucide-react';
import { buttonClass } from '@/lib/ui';

/**
 * Scout and coach actions. In production, render this only for verified SCOUT / COACH / ORG roles
 * and wire each button to its endpoint: POST /shortlists/:id/items, POST /athletes/:id/contact-requests,
 * POST /invites.
 */
export function ActionBar({ name, slug }: { name: string; slug: string }) {
  const [saved, setSaved] = useState(false);
  const [requested, setRequested] = useState(false);
  const [invited, setInvited] = useState(false);

  function share() {
    const url = typeof window !== 'undefined' ? window.location.href : `/athletes/${slug}`;
    const text = `Have a look at ${name}'s sports portfolio on Vanguard`;
    if (navigator.share) {
      navigator.share({ title: name, text, url }).catch(() => {});
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener');
    }
  }

  return (
    <div className="fixed inset-x-0 bottom-14 z-30 border-t border-line bg-white/95 backdrop-blur md:bottom-0">
      <div className="container-page flex items-center gap-2 py-2">
        <button type="button" onClick={() => setSaved((s) => !s)} aria-pressed={saved} className={buttonClass(saved ? 'sun' : 'outline', 'sm')}>
          {saved ? <BookmarkCheck className="h-4 w-4" aria-hidden="true" /> : <Bookmark className="h-4 w-4" aria-hidden="true" />}
          <span className="hidden sm:inline">{saved ? 'Shortlisted' : 'Shortlist'}</span>
        </button>
        <button type="button" onClick={() => setRequested(true)} disabled={requested} className={buttonClass('primary', 'sm', 'flex-1 sm:flex-none')}>
          <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          {requested ? 'Request sent to guardian' : 'Request contact'}
        </button>
        <button type="button" onClick={() => setInvited(true)} disabled={invited} className={buttonClass('outline', 'sm')}>
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{invited ? 'Invite sent' : 'Invite to trial'}</span>
          <span className="sm:hidden">{invited ? 'Sent' : 'Invite'}</span>
        </button>
        <button type="button" onClick={share} aria-label={`Share ${name}'s portfolio`} className={buttonClass('ghost', 'sm')}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
