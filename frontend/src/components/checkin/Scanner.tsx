'use client';

import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';

/** Opens the rear camera and reads QR codes. Mount it only when the organiser taps "Start camera". */
export function Scanner({ onScan, paused }: { onScan: (text: string) => void; paused: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onScanRef = useRef(onScan);
  const pausedRef = useRef(paused);
  const [error, setError] = useState('');
  useEffect(() => {
    onScanRef.current = onScan;
    pausedRef.current = paused;
  }, [onScan, paused]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    let last = { text: '', at: 0 };

    function tick() {
      if (stopped) return;
      const v = videoRef.current;
      const c = canvasRef.current;
      if (v && c && !pausedRef.current && v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
        const scale = Math.min(1, 480 / v.videoWidth);
        c.width = Math.round(v.videoWidth * scale);
        c.height = Math.round(v.videoHeight * scale);
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(v, 0, 0, c.width, c.height);
          const img = ctx.getImageData(0, 0, c.width, c.height);
          const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
          const now = Date.now();
          if (code?.data && (code.data !== last.text || now - last.at > 3000)) {
            last = { text: code.data, at: now };
            onScanRef.current(code.data);
          }
        }
      }
      timer = window.setTimeout(tick, 200);
    }

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(window.isSecureContext ? 'This browser cannot open the camera.' : 'The camera only works on a secure (https) page.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        tick();
      } catch (e) {
        const name = (e as DOMException).name;
        setError(
          name === 'NotAllowedError' ? 'Camera permission was blocked. Allow the camera in the browser settings, or use the backup code below.'
          : name === 'NotFoundError' ? 'No camera found on this device. Use the backup code below.'
          : 'The camera could not start. Use the backup code below.'
        );
      }
    }

    start();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (error) return <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm font-medium text-danger">{error}</p>;

  return (
    <div className="relative overflow-hidden rounded-xl bg-ink">
      <video ref={videoRef} playsInline muted className="aspect-[4/3] w-full object-cover" aria-label="Camera view for scanning passes" />
      <canvas ref={canvasRef} className="hidden" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-8 rounded-2xl border-4 border-sun/90" />
    </div>
  );
}