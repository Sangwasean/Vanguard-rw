'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { getVerificationDocument } from '@/lib/api-verifications';

const VerificationPdfPreview = dynamic(() => import('./VerificationPdfPreview'), {
  ssr: false,
  loading: () => <p role="status" className="text-sm text-mute">Preparing PDF preview…</p>,
});

type Preview = { kind: 'image'; url: string } | { kind: 'pdf'; file: Blob };

export function VerificationDocumentPreview({ token, id, label }: { token: string; id: string; label: string }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let imageUrl: string | undefined;

    getVerificationDocument(token, id, controller.signal)
      .then((file) => {
        if (controller.signal.aborted) return;
        if (file.type === 'application/pdf') {
          setPreview({ kind: 'pdf', file });
          return;
        }
        imageUrl = URL.createObjectURL(file);
        setPreview({ kind: 'image', url: imageUrl });
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load the preview.');
      });

    return () => {
      controller.abort();
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [id, token]);

  return (
    <section aria-label={`${label} preview`} className="mt-3 rounded-lg border border-line bg-chalk p-3">
      {error ? <p role="alert" className="text-sm text-danger">{error}</p>
        : !preview ? <p role="status" className="text-sm text-mute">Loading document preview…</p>
          : preview.kind === 'pdf' ? <VerificationPdfPreview file={preview.file} label={label} />
            // The image bytes are private and rendered from a browser-only blob URL.
            // eslint-disable-next-line @next/next/no-img-element
            : <img src={preview.url} alt={`${label} submitted for verification`} className="mx-auto h-auto max-w-full rounded bg-white"
                onError={() => setError('This image could not be previewed. Ask for a clearer copy.')} />}
    </section>
  );
}
