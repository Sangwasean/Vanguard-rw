import type { Metadata } from 'next';
import { Contact } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScoutProfileEditor } from '@/components/scout/ScoutProfileEditor';

export const metadata: Metadata = { title: 'My scout profile' };

export default function ScoutProfileEditPage() {
  return (
    <div className="container-page max-w-3xl py-8">
      <PageHeader
        icon={Contact}
        eyebrow="Scout"
        title="My scout profile"
        description="Families see this when you ask to contact their athlete. A clear profile helps them say yes."
      />
      <ScoutProfileEditor />
    </div>
  );
}
