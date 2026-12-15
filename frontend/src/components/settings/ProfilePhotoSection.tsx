'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, ImageUp, Trash2 } from 'lucide-react';
import { removeAvatar, uploadAvatar } from '@/lib/api-account';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { centeredCrop, PhotoCropper, renderCrop, type LoadedPhoto, type PhotoCrop } from './PhotoCropper';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
/** The original may be a large phone photo: it is resized in the browser, so only the 512 px result is uploaded. */
const MAX_ORIGINAL_MB = 20;
const MIN_SIDE = 64;

async function loadPhoto(file: File): Promise<LoadedPhoto> {
  if (!ACCEPTED_TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG or WebP photo.');
  if (file.size > MAX_ORIGINAL_MB * 1024 * 1024) throw new Error(`That photo is larger than ${MAX_ORIGINAL_MB} MB. Choose a smaller one.`);

  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('That file could not be opened as a photo. Try another one.');
  }
  if (Math.min(image.naturalWidth, image.naturalHeight) < MIN_SIDE) {
    URL.revokeObjectURL(url);
    throw new Error(`That photo is too small. Choose one at least ${MIN_SIDE} pixels wide and tall.`);
  }
  return { url, image, width: image.naturalWidth, height: image.naturalHeight };
}

/** Upload, crop, replace and remove the signed-in user's profile photo. */
export function ProfilePhotoSection() {
  const { user, accessToken, updateApiUser } = useSession();
  const fileInput = useRef<HTMLInputElement>(null);
  const chooseButton = useRef<HTMLButtonElement>(null);
  const confirmRemoveButton = useRef<HTMLButtonElement>(null);
  const [photo, setPhoto] = useState<LoadedPhoto | null>(null);
  const [crop, setCrop] = useState<PhotoCrop | null>(null);
  const [busy, setBusy] = useState<'loading' | 'uploading' | 'removing' | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  useEffect(() => {
    if (confirmingRemove) confirmRemoveButton.current?.focus();
  }, [confirmingRemove]);

  if (!user || !accessToken) return null;
  const token = accessToken;
  const hasPhoto = Boolean(user.avatarUrl);

  async function pick(file: File | undefined) {
    if (!file || busy) return;
    setError('');
    setStatus('');
    setConfirmingRemove(false);
    setBusy('loading');
    try {
      const loaded = await loadPhoto(file);
      setPhoto(loaded);
      setCrop(centeredCrop(loaded));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That photo could not be opened.');
    } finally {
      setBusy(null);
    }
  }

  function closeEditor() {
    setPhoto(null);
    setCrop(null);
    setProgress(0);
    requestAnimationFrame(() => chooseButton.current?.focus());
  }

  async function save() {
    if (!photo || !crop) return;
    setError('');
    setBusy('uploading');
    setProgress(0);
    try {
      const blob = await renderCrop(photo, crop);
      updateApiUser(await uploadAvatar(token, blob, setProgress));
      setStatus(hasPhoto ? 'Your profile photo was changed.' : 'Your profile photo was added.');
      closeEditor();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your photo could not be uploaded. Please try again.');
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setError('');
    setBusy('removing');
    try {
      updateApiUser(await removeAvatar(token));
      setStatus('Your profile photo was removed. Your initials show instead.');
      setConfirmingRemove(false);
      requestAnimationFrame(() => chooseButton.current?.focus());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your photo could not be removed. Please try again.');
    } finally {
      setBusy(null);
    }
  }

  const uploading = busy === 'uploading';

  return (
    <section id="photo" aria-labelledby="photo-h" className="panel scroll-mt-20 p-4">
      <h2 id="photo-h" className="text-xl font-bold">Profile photo</h2>
      <p className="mt-1 text-sm text-mute">
        Shown next to your name in messages, comments, search and on your public profile. Use a clear photo of yourself,
        never of a child: athlete profiles do not show photos.
      </p>

      <input
        ref={fileInput}
        type="file"
        accept={ACCEPTED_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          void pick(event.target.files?.[0]);
          event.target.value = '';
        }}
      />

      {photo && crop ? (
        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start" onKeyDown={(event) => { if (event.key === 'Escape' && !uploading) closeEditor(); }}>
          <PhotoCropper photo={photo} crop={crop} onChange={setCrop} disabled={uploading} />
          <div className="min-w-0 flex-1 space-y-3">
            <p className="font-semibold">Position your photo</p>
            <p className="text-sm text-mute">Only the part inside the circle is shown. The photo is resized before upload and its location data is removed.</p>
            {uploading && (
              <div>
                <div
                  role="progressbar"
                  aria-label="Uploading photo"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress * 100)}
                  className="h-2 overflow-hidden rounded-full bg-line"
                >
                  <div className="h-full rounded-full bg-pitch transition-[width] duration-150" style={{ width: `${Math.max(4, progress * 100)}%` }} />
                </div>
                <p className="mt-1 text-xs text-mute">{progress < 1 ? `Uploading… ${Math.round(progress * 100)}%` : 'Saving…'}</p>
              </div>
            )}
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void save()} disabled={uploading} className={buttonClass('primary', 'md')}>
                {uploading ? 'Saving photo…' : 'Save photo'}
              </button>
              <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading} className={buttonClass('outline', 'md')}>
                Choose another
              </button>
              <button type="button" onClick={closeEditor} disabled={uploading} className={buttonClass('ghost', 'md')}>Cancel</button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = 'copy';
            setDragOver(true);
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOver(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            void pick(event.dataTransfer.files[0]);
          }}
          className={cn(
            'mt-4 flex flex-col items-center gap-4 rounded-xl border-2 border-dashed p-4 text-center transition-colors sm:flex-row sm:text-left',
            dragOver ? 'border-pitch bg-pitch-soft' : 'border-line',
          )}
        >
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={busy !== null}
            className="group relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch focus-visible:ring-offset-2"
            aria-label={hasPhoto ? 'Change profile photo' : 'Add a profile photo'}
            tabIndex={-1}
          >
            <Avatar name={user.name} src={user.avatarUrl} size="xl" />
            <span aria-hidden="true" className="absolute bottom-0 right-0 flex size-8 items-center justify-center rounded-full border-2 border-white bg-pitch text-white shadow-sm group-hover:bg-pitch-dark">
              <Camera className="size-4" />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{dragOver ? 'Drop your photo here' : hasPhoto ? 'This is how others see you' : 'Add a photo so people recognise you'}</p>
            <p className="mt-0.5 text-sm text-mute">Drag a photo here or choose one. JPG, PNG or WebP.</p>
            {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
            {status && <p role="status" className="mt-3 rounded-lg bg-pitch-soft p-3 text-sm">{status}</p>}

            {confirmingRemove ? (
              <div className="mt-3 rounded-lg bg-red-50 p-3">
                <p className="text-sm font-semibold" id="remove-photo-q">Remove your profile photo?</p>
                <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
                  <button ref={confirmRemoveButton} type="button" aria-describedby="remove-photo-q" onClick={() => void remove()} disabled={busy !== null} className={buttonClass('danger', 'sm')}>
                    {busy === 'removing' ? 'Removing…' : 'Remove photo'}
                  </button>
                  <button type="button" onClick={() => { setConfirmingRemove(false); requestAnimationFrame(() => chooseButton.current?.focus()); }} disabled={busy !== null} className={buttonClass('outline', 'sm')}>
                    Keep it
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                <button ref={chooseButton} type="button" onClick={() => fileInput.current?.click()} disabled={busy !== null} className={buttonClass('outline', 'sm')}>
                  <ImageUp className="size-4" aria-hidden="true" />
                  {busy === 'loading' ? 'Opening photo…' : hasPhoto ? 'Change photo' : 'Upload photo'}
                </button>
                {hasPhoto && (
                  <button type="button" onClick={() => { setStatus(''); setError(''); setConfirmingRemove(true); }} disabled={busy !== null} className={buttonClass('outline', 'sm')}>
                    <Trash2 className="size-4" aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
