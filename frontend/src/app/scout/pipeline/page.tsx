import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RecruitmentPipeline } from '@/components/scout/RecruitmentPipeline';

export const metadata: Metadata = { title: 'Recruitment pipeline' };

export default function PipelinePage() {
  return (
    <Suspense fallback={<div className="container-page py-10 text-mute">Loading your pipeline...</div>}>
      <RecruitmentPipeline />
    </Suspense>
  );
}
