'use client';

import { useId, useState, type FormEvent } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { submitContactMessage, type ContactTopic } from '@/lib/api-public';
import { AuthApiError } from '@/lib/auth';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';

type TopicValue = ContactTopic;

/** Maps API field names to this form's error keys. */
const SERVER_FIELDS: Record<string, string> = { name: 'name', email: 'email', message: 'message', phone: 'phone', organization: 'organization', topic: 'topic' };

const TOPICS: { value: TopicValue; label: string }[] = [
  { value: 'support', label: 'Athlete or parent support' },
  { value: 'club', label: 'Club or academy onboarding' },
  { value: 'event', label: 'Tryout, camp, or event listing' },
  { value: 'safeguarding', label: 'Under-18 safeguarding & privacy' },
  { value: 'general', label: 'General inquiry' },
];

function normalizeTopic(raw?: string): TopicValue {
  if (raw === 'support' || raw === 'club' || raw === 'event' || raw === 'safeguarding' || raw === 'general') {
    return raw;
  }
  return 'general';
}

export function ContactForm({ initialTopic }: { initialTopic?: string }) {
  const baseId = useId();
  const [topic, setTopic] = useState<TopicValue>(normalizeTopic(initialTopic));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [organization, setOrganization] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState('');
  const { accessToken } = useSession();

  function validate() {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Enter your full name.';
    if (!email.trim()) {
      next.email = 'Enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (message.trim().length < 15) {
      next.message = 'Please provide at least 15 characters so our team can help.';
    }
    return next;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setFailure('');
    setSending(true);
    try {
      const reference = await submitContactMessage({
        topic,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        organization: organization.trim() || undefined,
        message: message.trim(),
      }, accessToken);
      setSubmittedRef(reference);
    } catch (cause) {
      if (cause instanceof AuthApiError && cause.errors) {
        const fieldErrors: Record<string, string> = {};
        for (const [field, messages] of Object.entries(cause.errors)) {
          const key = SERVER_FIELDS[field];
          if (key && messages?.[0]) fieldErrors[key] = messages[0];
        }
        setErrors(fieldErrors);
      }
      setFailure(
        cause instanceof AuthApiError && cause.status === 429
          ? 'You have sent several messages recently. Please wait a while and try again, or email us directly.'
          : cause instanceof Error ? cause.message : 'Your message could not be sent. Please try again.',
      );
    } finally {
      setSending(false);
    }
  }

  function handleReset() {
    setName('');
    setEmail('');
    setPhone('');
    setOrganization('');
    setMessage('');
    setErrors({});
    setFailure('');
    setSubmittedRef(null);
  }

  if (submittedRef) {
    return (
      <div className="rounded-2xl border border-pitch/25 bg-white p-6 shadow-sm sm:p-8" role="status" aria-live="polite">
        <div className="flex items-start gap-3">
          <CheckCircle2 size={24} className="mt-0.5 shrink-0 text-pitch" aria-hidden="true" />
          <div>
            <h2 className="font-display text-2xl font-extrabold text-ink">Message received</h2>
            <p className="mt-2 text-sm leading-relaxed text-mute">
              Thank you, <span className="font-semibold text-ink">{name}</span>. Your inquiry has been logged under reference{' '}
              <span className="rounded bg-pitch-soft px-1.5 py-0.5 font-mono text-xs font-bold text-pitch-dark">
                {submittedRef}
              </span>
              . We will reply to <span className="font-semibold text-ink">{email}</span> within one business day.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className={`${buttonClass('outline', 'md')} mt-5`}
            >
              Send another message
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
      className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8"
    >
      <h2 className="font-display text-2xl font-extrabold text-ink">Send us a message</h2>
      <p className="mt-1 text-sm text-mute">
        Fields marked with * are required.
      </p>

      <div className="mt-6 space-y-4">
        <div>
          <label htmlFor={`${baseId}-topic`} className="label">
            Topic
          </label>
          <select
            id={`${baseId}-topic`}
            value={topic}
            onChange={(e) => setTopic(e.target.value as TopicValue)}
            className="field"
          >
            {TOPICS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${baseId}-name`} className="label">
              Full name *
            </label>
            <input
              id={`${baseId}-name`}
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aline Uwase"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? `${baseId}-name-err` : undefined}
              className="field"
            />
            {errors.name && (
              <p id={`${baseId}-name-err`} role="alert" className="mt-1 text-xs font-medium text-danger">
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={`${baseId}-email`} className="label">
              Email address *
            </label>
            <input
              id={`${baseId}-email`}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? `${baseId}-email-err` : undefined}
              className="field"
            />
            {errors.email && (
              <p id={`${baseId}-email-err`} role="alert" className="mt-1 text-xs font-medium text-danger">
                {errors.email}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${baseId}-phone`} className="label">
              Phone / WhatsApp (optional)
            </label>
            <input
              id={`${baseId}-phone`}
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+250 7XX XXX XXX"
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? `${baseId}-phone-err` : undefined}
              className="field"
            />
            {errors.phone && (
              <p id={`${baseId}-phone-err`} role="alert" className="mt-1 text-xs font-medium text-danger">
                {errors.phone}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={`${baseId}-org`} className="label">
              Club, school, or academy (optional)
            </label>
            <input
              id={`${baseId}-org`}
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="e.g. Kimironko Netball Academy"
              className="field"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor={`${baseId}-message`} className="label">
              Message *
            </label>
            <span className="text-xs text-mute">{message.length}/1000</span>
          </div>
          <textarea
            id={`${baseId}-message`}
            rows={5}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us how we can help..."
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? `${baseId}-message-err` : undefined}
            className="field min-h-[132px] py-2.5"
          />
          {errors.message && (
            <p id={`${baseId}-message-err`} role="alert" className="mt-1 text-xs font-medium text-danger">
              {errors.message}
            </p>
          )}
        </div>

        {failure && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">
            {failure}
          </p>
        )}

        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-mute">
            For urgent under-18 safeguarding concerns, email{' '}
            <span className="font-semibold text-ink">safeguarding@vanguard.rw</span> directly.
          </p>
          <button type="submit" disabled={sending} className={`${buttonClass('primary', 'lg')} shrink-0`}>
            {sending ? 'Sending…' : 'Send message'} {!sending && <Send size={16} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </form>
  );
}
