'use client';

import { useEffect } from 'react';

export function SwRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV === 'production') {
      void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
      return;
    }
    void navigator.serviceWorker.getRegistration('/').then(async registration => {
      const worker = registration?.active;
      if (!worker || new URL(worker.scriptURL).pathname !== '/sw.js') return;
      const controlled = navigator.serviceWorker.controller?.scriptURL === worker.scriptURL;
      if (await registration.unregister() && controlled) window.location.reload();
    }).catch(() => undefined);
  }, []);
  return null;
}
