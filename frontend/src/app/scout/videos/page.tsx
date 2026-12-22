import type { Metadata } from 'next';
import { VideoLibrary } from '@/components/scout/VideoLibrary';

export const metadata: Metadata = { title: 'Video scouting' };

export default function Page() {
  return <VideoLibrary />;
}
