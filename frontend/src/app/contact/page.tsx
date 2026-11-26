import type { Metadata } from 'next';
import Link from 'next/link';
import { Building2, Clock, Mail, MapPin, ShieldAlert } from 'lucide-react';
import { ContactForm } from '@/components/contact/ContactForm';

export const metadata: Metadata = {
  title: 'Contact us',
  description:
    'Contact Vanguard Rwanda for athlete and parent support, club onboarding, tryout listings, or safeguarding inquiries.',
};

const CHANNELS = [
  {
    icon: Mail,
    title: 'Athlete & parent support',
    detail: 'Profile drafts, account verification, and event passes.',
    contact: 'support@vanguard.rw',
  },
  {
    icon: Building2,
    title: 'Clubs & event organisers',
    detail: 'Academy directory listings, tryout publishing, and QR check-in.',
    contact: 'partners@vanguard.rw',
  },
  {
    icon: ShieldAlert,
    title: 'Safeguarding & privacy',
    detail: 'Under-18 consent, profile takedowns, and data requests.',
    contact: 'safeguarding@vanguard.rw',
  },
];

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const { topic } = await searchParams;

  return (
    <div className="bg-chalk">
      <section className="bg-pitch-dark text-white">
        <div className="container-page py-12 sm:py-16">
          <p className="flex items-center gap-3 text-sm font-bold text-sun">
            <span aria-hidden="true" className="h-0.5 w-7 bg-current" />
            Contact Vanguard
          </p>
          <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.02] tracking-[-0.04em] sm:text-5xl">
            Get in touch
          </h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-pitch-soft">
            Questions about athlete profiles, under-18 consent, club onboarding, or tryouts? Our Kigali team is ready to help.
          </p>
        </div>
      </section>

      <div className="container-page grid gap-10 py-12 sm:py-16 lg:grid-cols-[0.88fr_1.12fr] lg:gap-12">
        <aside className="space-y-6">
          <div className="space-y-4">
            {CHANNELS.map(({ icon: Icon, title, detail, contact }) => (
              <div
                key={title}
                className="flex items-start gap-3.5 rounded-xl border border-line bg-white p-4"
              >
                <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-pitch-soft text-pitch-dark">
                  <Icon size={19} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base font-extrabold text-ink">{title}</h2>
                  <p className="mt-0.5 text-sm text-mute">{detail}</p>
                  <p className="mt-1.5 text-sm font-bold text-pitch-dark">{contact}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-line bg-white p-5 text-sm text-mute">
            <div className="flex items-center gap-2 font-semibold text-ink">
              <MapPin size={16} className="text-pitch" aria-hidden="true" />
              <span>Kigali, Rwanda</span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <Clock size={16} className="text-pitch" aria-hidden="true" />
              <span>Monday – Friday · 08:30 – 17:30 CAT</span>
            </div>
            <p className="mt-3 border-t border-line pt-3">
              Looking for quick answers?{' '}
              <Link href="/#faq" className="font-bold text-pitch-dark underline underline-offset-4">
                Browse the FAQ
              </Link>
              .
            </p>
          </div>
        </aside>

        <ContactForm initialTopic={topic} />
      </div>
    </div>
  );
}
