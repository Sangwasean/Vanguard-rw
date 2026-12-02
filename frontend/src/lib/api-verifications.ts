import { API_BASE_URL, AuthApiError, request } from './auth';

/** Athlete ID-document verification: owner uploads and the platform-admin review queue. */

export type VerificationDocumentType = 'NATIONAL_ID' | 'BIRTH_CERTIFICATE' | 'SCHOOL_ID' | 'PASSPORT';
export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export const DOCUMENT_TYPE_LABEL: Record<VerificationDocumentType, string> = {
  NATIONAL_ID: 'National ID',
  BIRTH_CERTIFICATE: 'Birth certificate',
  SCHOOL_ID: 'School ID',
  PASSPORT: 'Passport',
};

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_DOCUMENT_TYPES = 'image/jpeg,image/png,image/webp,application/pdf';

export interface AthleteVerification {
  id: string;
  documentType: VerificationDocumentType;
  status: VerificationStatus;
  rejectionReason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

/** What a platform admin sees in the queue. */
export interface QueuedVerification extends AthleteVerification {
  athleteName: string;
  athleteSlug: string;
  guardianName: string;
  selfManaged: boolean;
  /** The date of birth on the profile now. */
  claimedDob: string;
  documentDob: string | null;
  documentAvailable: boolean;
}

const V1 = `${API_BASE_URL}/api/v1`;

export async function getAthleteVerifications(token: string, slug: string): Promise<AthleteVerification[]> {
  const { data } = await request<{ data: AthleteVerification[] }>(
    `${V1}/athletes/${encodeURIComponent(slug)}/verifications`, undefined, token,
  );
  return data;
}

/** Multipart upload; `request` only sends JSON, so this uses fetch directly with the same error handling. */
export async function submitAthleteVerification(
  token: string, slug: string, documentType: VerificationDocumentType, file: File,
): Promise<AthleteVerification> {
  const form = new FormData();
  form.append('document_type', documentType);
  form.append('document', file);

  let response: Response;
  try {
    response = await fetch(`${V1}/athletes/${encodeURIComponent(slug)}/verifications`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new AuthApiError('Could not reach the Vanguard API. Check your connection and try again.', 0);
  }

  const payload = await response.json().catch(() => ({})) as {
    data?: AthleteVerification; detail?: string; message?: string; code?: string; errors?: Record<string, string[]>;
  };
  if (!response.ok || !payload.data) {
    const fieldError = payload.errors ? Object.values(payload.errors).flat()[0] : undefined;
    throw new AuthApiError(
      fieldError ?? payload.detail ?? payload.message ?? 'The document could not be uploaded.',
      response.status, payload.code, payload.errors,
    );
  }
  return payload.data;
}

export async function getVerificationQueue(token: string): Promise<QueuedVerification[]> {
  const { data } = await request<{ data: QueuedVerification[] }>(`${V1}/admin/verifications`, undefined, token);
  return data;
}

export async function getVerificationDocument(token: string, id: string, signal: AbortSignal): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(`${V1}/admin/verifications/${encodeURIComponent(id)}/document`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal,
    });
  } catch {
    throw new AuthApiError('Could not reach the Vanguard API. Check your connection and try again.', 0);
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { detail?: string; code?: string };
    throw new AuthApiError(payload.detail ?? 'The document could not be opened.', response.status, payload.code);
  }
  const document = await response.blob();
  if (!ACCEPTED_DOCUMENT_TYPES.split(',').includes(document.type)) {
    throw new AuthApiError('This file type cannot be previewed. Ask for a JPEG, PNG, WebP or PDF copy.', response.status);
  }
  return document;
}

export async function decideVerification(
  token: string,
  id: string,
  decision: { decision: 'approve'; documentDob: string } | { decision: 'reject'; documentDob?: string; reason: string },
): Promise<QueuedVerification> {
  const { data } = await request<{ data: QueuedVerification }>(
    `${V1}/admin/verifications/${encodeURIComponent(id)}/decision`,
    {
      decision: decision.decision,
      document_date_of_birth: decision.documentDob || null,
      ...(decision.decision === 'reject' ? { reason: decision.reason } : {}),
    },
    token,
  );
  return data;
}
