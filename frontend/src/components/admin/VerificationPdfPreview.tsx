'use client';

import { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist';
import { buttonClass } from '@/lib/ui';

GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

export default function VerificationPdfPreview({ file, label }: { file: Blob; label: string }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let task: ReturnType<typeof getDocument> | undefined;

    async function load() {
      try {
        const data = new Uint8Array(await file.arrayBuffer());
        if (!active) return;
        task = getDocument({ data, isEvalSupported: false });
        const loaded = await task.promise;
        if (active) setPdf(loaded);
      } catch {
        if (active) setError('This PDF could not be previewed. Ask for a readable, unlocked copy.');
      }
    }

    void load();
    return () => {
      active = false;
      void task?.destroy().catch(() => {});
    };
  }, [file]);

  if (error) return <p role="alert" className="text-sm text-danger">{error}</p>;
  if (!pdf) return <p role="status" className="text-sm text-mute">Loading PDF…</p>;

  return (
    <div className="space-y-3">
      {pdf.numPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className={buttonClass('outline', 'sm')}>Previous</button>
          <p aria-live="polite" className="text-sm tabular-nums">Page {page} of {pdf.numPages}</p>
          <button type="button" disabled={page === pdf.numPages} onClick={() => setPage(page + 1)} className={buttonClass('outline', 'sm')}>Next</button>
        </div>
      )}
      <PdfPage key={page} pdf={pdf} number={page} label={label} />
    </div>
  );
}

function PdfPage({ pdf, number, label }: { pdf: PDFDocumentProxy; number: number; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let active = true;
    let render: RenderTask | undefined;

    async function draw() {
      try {
        const page = await pdf.getPage(number);
        const target = canvas.current;
        if (!active || !target) return;
        const size = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(1500 / size.width, 2000 / size.height) });
        target.width = Math.ceil(viewport.width);
        target.height = Math.ceil(viewport.height);
        render = page.render({ canvas: target, viewport });
        await render.promise;
        if (active) setState('ready');
      } catch {
        if (active) setState('failed');
      }
    }

    void draw();
    return () => {
      active = false;
      render?.cancel();
    };
  }, [number, pdf]);

  return (
    <>
      {state === 'loading' && <p role="status" className="text-sm text-mute">Rendering page…</p>}
      {state === 'failed' && <p role="alert" className="text-sm text-danger">This page could not be previewed.</p>}
      <canvas ref={canvas} hidden={state !== 'ready'} role="img" aria-label={`${label}, page ${number}`} className="mx-auto h-auto max-w-full rounded bg-white" />
    </>
  );
}
