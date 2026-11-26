'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';

export function HomeProfileLink({
  className = buttonClass('primary', 'lg'),
  label = 'Create a profile',
}: { className?: string; label?: string } = {}) {
  const { authenticated } = useSession();

  return (
    <Link href={authenticated ? '/athletes/new' : '/register'} className={className}>
      {label} <ArrowRight size={18} aria-hidden="true" />
    </Link>
  );
}
