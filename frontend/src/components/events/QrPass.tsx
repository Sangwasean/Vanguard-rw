'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';

export interface PassData {
  eventTitle: string;
  athleteName: string;
  startsAt: string;
  venue: string;
  token: string;
  /** The 6-character backup code the server issued with the pass. */
  code: string;
}

export function QrPass({ pass }: { pass: PassData }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(pass.token, { margin: 1, width: 280, errorCorrectionLevel: 'M' })
      .then((url) => alive && setSrc(url))
      .catch(() => alive && setSrc(''));
    return () => { alive = false; };
  }, [pass.token]);

  const filename = `vanguard-pass-${pass.athleteName.toLowerCase().replace(/\s+/g, '-')}.png`;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="bg-pitch px-4 py-3 text-white">
        <p className="text-xs text-white/80">Event pass</p>
        <h3 className="font-display text-lg font-bold leading-tight">{pass.eventTitle}</h3>
      </div>
      <div className="flex flex-col items-center gap-3 p-4">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={`QR code for ${pass.athleteName}`} width={200} height={200} className="h-[200px] w-[200px]" />
        ) : (
          <div className="flex h-[200px] w-[200px] items-center justify-center rounded bg-chalk text-sm text-mute">Creating pass...</div>
        )}
        <div className="text-center">
          <p className="font-semibold">{pass.athleteName}</p>
          <p className="text-sm text-mute">{formatDate(pass.startsAt, true)}</p>
          <p className="text-sm text-mute">{pass.venue}</p>
          <p className="mt-1 text-sm font-medium">Backup code: <span className="font-mono tracking-widest">{pass.code}</span></p>
        </div>
        <p className="text-center text-xs text-mute">Show this code at the gate. It works without internet once saved.</p>
        {src && (
          <a href={src} download={filename} className={buttonClass('outline', 'md', 'w-full')}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Download pass
          </a>
        )}
      </div>
    </div>
  );
}
