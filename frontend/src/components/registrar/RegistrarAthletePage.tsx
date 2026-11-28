'use client';

import { RegistrarGate } from './RegistrarGate';
import { RegistrarAthleteEditor } from './RegistrarAthleteEditor';

export function RegistrarAthletePage({ slug }: { slug: string }) {
  return <RegistrarGate>{(token) => <RegistrarAthleteEditor token={token} slug={slug} />}</RegistrarGate>;
}
