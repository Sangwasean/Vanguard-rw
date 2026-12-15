'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

/** A photo decoded in the browser, ready to crop. `url` is an object URL the caller revokes. */
export interface LoadedPhoto {
  url: string;
  image: HTMLImageElement;
  width: number;
  height: number;
}

/** The square to keep: its centre in the photo's own pixels, and how far it is zoomed in. */
export interface PhotoCrop {
  centerX: number;
  centerY: number;
  zoom: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
const OUTPUT_SIZE = 512;
const KEY_STEP = 0.04;

/** The side of the square crop, in the photo's pixels. At zoom 1 it is the photo's shorter side. */
function cropSide(photo: LoadedPhoto, zoom: number): number {
  return Math.min(photo.width, photo.height) / zoom;
}

/** Keeps the crop inside the photo, so no empty space can show in the circle. */
export function clampCrop(photo: LoadedPhoto, crop: PhotoCrop): PhotoCrop {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, crop.zoom));
  const half = cropSide(photo, zoom) / 2;
  return {
    zoom,
    centerX: Math.min(photo.width - half, Math.max(half, crop.centerX)),
    centerY: Math.min(photo.height - half, Math.max(half, crop.centerY)),
  };
}

export function centeredCrop(photo: LoadedPhoto): PhotoCrop {
  return { centerX: photo.width / 2, centerY: photo.height / 2, zoom: MIN_ZOOM };
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Draws the crop onto a 512×512 canvas and encodes it as WebP, or JPEG where the browser cannot encode WebP.
 * Re-encoding also drops the original file's metadata, such as where the photo was taken.
 */
export async function renderCrop(photo: LoadedPhoto, crop: PhotoCrop): Promise<Blob> {
  const side = cropSide(photo, crop.zoom);
  const canvas = document.createElement('canvas');
  canvas.width = OUTPUT_SIZE;
  canvas.height = OUTPUT_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Your browser could not prepare the photo.');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
  context.imageSmoothingQuality = 'high';
  context.drawImage(photo.image, crop.centerX - side / 2, crop.centerY - side / 2, side, side, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

  const webp = await canvasBlob(canvas, 'image/webp', 0.85);
  if (webp && webp.type === 'image/webp') return webp;
  const jpeg = await canvasBlob(canvas, 'image/jpeg', 0.88);
  if (!jpeg) throw new Error('Your browser could not prepare the photo.');
  return jpeg;
}

/**
 * Square crop with a circular guide. Drag the photo (mouse, touch or pen) or use the arrow keys to position it, and
 * the slider, the buttons or the + and − keys to zoom.
 */
export function PhotoCropper({ photo, crop, onChange, disabled = false }: {
  photo: LoadedPhoto;
  crop: PhotoCrop;
  onChange: (crop: PhotoCrop) => void;
  disabled?: boolean;
}) {
  const hintId = useId();
  const zoomId = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointerId: number; x: number; y: number; crop: PhotoCrop; photoPxPerScreenPx: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    viewport.current?.focus();
  }, [photo]);

  const side = cropSide(photo, crop.zoom);
  const imageStyle = {
    width: `${(photo.width / side) * 100}%`,
    height: `${(photo.height / side) * 100}%`,
    left: `${(-(crop.centerX - side / 2) / side) * 100}%`,
    top: `${(-(crop.centerY - side / 2) / side) * 100}%`,
  };

  const update = (next: PhotoCrop) => onChange(clampCrop(photo, next));
  const zoomBy = (delta: number) => update({ ...crop, zoom: crop.zoom + delta });

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (disabled || !viewport.current || (event.pointerType === 'mouse' && event.button !== 0)) return;
    viewport.current.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      crop,
      photoPxPerScreenPx: side / viewport.current.getBoundingClientRect().width,
    };
    setDragging(true);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.pointerId !== event.pointerId) return;
    update({
      ...start.crop,
      centerX: start.crop.centerX - (event.clientX - start.x) * start.photoPxPerScreenPx,
      centerY: start.crop.centerY - (event.clientY - start.y) * start.photoPxPerScreenPx,
    });
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    const step = side * (event.shiftKey ? 0.2 : 0.05);
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[event.key]) {
      const [x, y] = moves[event.key];
      update({ ...crop, centerX: crop.centerX + x, centerY: crop.centerY + y });
    } else if (event.key === '+' || event.key === '=') {
      zoomBy(KEY_STEP * 5);
    } else if (event.key === '-' || event.key === '_') {
      zoomBy(-KEY_STEP * 5);
    } else {
      return;
    }
    event.preventDefault();
  }

  return (
    <div className="w-full max-w-xs">
      <div
        ref={viewport}
        role="group"
        aria-label="Photo position"
        aria-describedby={hintId}
        tabIndex={disabled ? -1 : 0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
        className={`relative aspect-square w-full touch-none select-none overflow-hidden rounded-2xl bg-ink outline-none ring-offset-2 focus-visible:ring-2 focus-visible:ring-pitch ${disabled ? 'opacity-70' : dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL being cropped, not a served image */}
        <img src={photo.url} alt="" draggable={false} className="pointer-events-none absolute max-w-none" style={imageStyle} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgba(18,36,27,0.6)] ring-2 ring-white/90" />
      </div>
      <p id={hintId} className="mt-2 text-xs text-mute">Drag the photo, or use the arrow keys, to position your face in the circle.</p>

      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={() => zoomBy(-0.25)} disabled={disabled || crop.zoom <= MIN_ZOOM} className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-pitch-soft disabled:opacity-40" aria-label="Zoom out">
          <Minus className="size-4" aria-hidden="true" />
        </button>
        <label htmlFor={zoomId} className="sr-only">Zoom</label>
        <input
          id={zoomId}
          type="range"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={KEY_STEP}
          value={crop.zoom}
          disabled={disabled}
          onChange={(event) => update({ ...crop, zoom: Number(event.target.value) })}
          aria-valuetext={`${Math.round(crop.zoom * 100)}%`}
          className="h-11 min-w-0 flex-1 accent-pitch"
        />
        <button type="button" onClick={() => zoomBy(0.25)} disabled={disabled || crop.zoom >= MAX_ZOOM} className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-pitch-soft disabled:opacity-40" aria-label="Zoom in">
          <Plus className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
