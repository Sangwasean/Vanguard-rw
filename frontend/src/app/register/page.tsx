'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Building2, CalendarCheck, Search, Users } from 'lucide-react';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { LocationPicker, type LocationValue } from '@/components/geo/LocationPicker';

const ROLES = [
  { id: 'GUARDIAN', title: 'Parent, guardian or athlete', text: 'Build a portfolio, register for tryouts and manage who can contact you.', icon: Users },
  { id: 'SCOUT', title: 'Coach or scout', text: 'Search talent, keep a private shortlist and invite players to trials. Credentials are checked first.', icon: Search },
  { id: 'ORG_ADMIN', title: 'Academy or club', text: 'Manage your roster, post announcements and host events.', icon: Building2 },
  { id: 'EVENT_ORGANIZER', title: 'Event organiser or federation', text: 'Publish tryouts and tournaments and scan passes at the gate.', icon: CalendarCheck },
];

export default function RegisterPage() {
  const [role, setRole] = useState('GUARDIAN');
  const [loc, setLoc] = useState<LocationValue>({ province: '', district: '', sector: '' });
  const [done, setDone] = useState(false);

  return (
    <div className="container-page max-w-2xl py-10">
      <h1 className="text-3xl font-extrabold">Create your account</h1>
      <p className="mt-1 text-sm text-mute">Already registered? <Link href="/login" className="font-semibold text-lake hover:underline">Sign in</Link></p>

      <form className="mt-6 space-y-6" onSubmit={(e) => { e.preventDefault(); setDone(true); /* POST /auth/register */ }}>
        <fieldset>
          <legend className="label">I am joining as</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {ROLES.map(({ id, title, text, icon: Icon }) => (
              <label key={id} className={cn('flex cursor-pointer gap-3 rounded-xl border p-3', role === id ? 'border-pitch bg-pitch-soft ring-1 ring-pitch' : 'border-line bg-white')}>
                <input type="radio" name="role" value={id} checked={role === id} onChange={() => setRole(id)} className="sr-only" />
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-pitch" aria-hidden="true" />
                <span><span className="block font-semibold">{title}</span><span className="block text-sm text-mute">{text}</span></span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="panel grid gap-4 p-4">
          <div>
            <label htmlFor="name" className="label">Full name</label>
            <input id="name" className="field" autoComplete="name" required />
          </div>
          <div>
            <label htmlFor="reg-phone" className="label">Phone number</label>
            <input id="reg-phone" className="field" type="tel" inputMode="tel" autoComplete="tel" placeholder="+250 78X XXX XXX" required />
          </div>
          <LocationPicker idPrefix="reg" allowAny={false} value={loc} onChange={setLoc} />
        </div>

        {role === 'GUARDIAN' && (
          <p className="rounded-lg bg-sun-soft p-3 text-sm">
            Athletes under 18 are managed by a parent or guardian. You will add your child&apos;s profile after sign-up, and you approve every request to contact them.
          </p>
        )}
        {role === 'SCOUT' && (
          <p className="rounded-lg bg-sun-soft p-3 text-sm">
            You can browse right away. To message athletes, upload a coaching licence or club letter. An admin reviews it, usually within two days.
          </p>
        )}

        <button type="submit" className={buttonClass('primary', 'lg', 'w-full')}>Create account</button>
        {done && <p role="status" className="rounded-lg bg-pitch-soft p-3 text-sm">Sign-up is not connected yet. Wire this form to <code>POST /api/v1/auth/register</code>.</p>}
      </form>
    </div>
  );
}
