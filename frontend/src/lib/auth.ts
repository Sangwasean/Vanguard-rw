import type { AthleteDraftPayload } from './wizard';

export interface AuthUser {
  id: number | string;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  phone?: string | null;
  gender?: string | null;
  /** Signed link to the profile photo; null shows the initials instead. Changes whenever the photo does. */
  avatar_url?: string | null;
  email_verified_at: string | null;
  account_type: string | null;
  /** Vetting state for scout accounts; scouts can only view athletes once approved. */
  scout_status?: 'pending' | 'approved' | 'rejected' | null;
  /** For coaches: whether a club has added them to its staff. */
  coach_linked?: boolean | null;
  organization_verified?: boolean | null;
  onboarding_goal?: OnboardingGoal | null;
  is_onboarded: boolean;
  onboarding_step: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuthApiErrorPayload {
  [field: string]: string[] | undefined;
}

export class AuthApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly errors?: AuthApiErrorPayload,
  ) {
    super(message);
    this.name = 'AuthApiError';
  }
}

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:8000').replace(/\/+$/, '');
const AUTH_BASE_URL = `${API_BASE_URL}/api/v1/auth`;
export const ACCESS_TOKEN_KEY = 'vanguard:access-token';
export const PENDING_EMAIL_KEY = 'vanguard:pending-email';
export const VERIFICATION_LINK_REQUESTED_AT_KEY = 'vanguard:verification-link-requested-at';
export const VERIFICATION_COMPLETED_KEY = 'vanguard:verification-completed';

interface ApiResponse {
  title?: string;
  message?: string;
  detail?: string;
  code?: string;
  error?: string | { code?: string; message?: string };
  errors?: AuthApiErrorPayload;
  data?: { access_token?: string };
}

function apiErrorMessage(payload: ApiResponse, fieldErrors?: AuthApiErrorPayload): string {
  const firstFieldError = fieldErrors ? Object.values(fieldErrors).flat()[0] : undefined;
  const nestedError = typeof payload.error === 'string' ? payload.error : payload.error?.message;
  return firstFieldError ?? nestedError ?? payload.detail ?? payload.message ?? payload.title ?? 'The request could not be completed.';
}

function apiErrorCode(payload: ApiResponse): string | undefined {
  return payload.code ?? (typeof payload.error === 'object' ? payload.error.code : undefined);
}

/** Fired on window when the API rejects the signed-in token (expired or revoked). The session provider signs out. */
export const SESSION_EXPIRED_EVENT = 'vanguard:session-expired';
export interface SessionExpiredDetail { token: string; code?: string }

/** A rate-limited request is retried this many times when the API asks for a short wait. */
const RATE_LIMIT_RETRIES = 2;
/** Longer waits are not retried automatically: the caller shows the error instead of hanging. */
const RATE_LIMIT_MAX_WAIT_SECONDS = 10;

function retryAfterSeconds(response: Response): number | null {
  const header = response.headers.get('Retry-After');
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds);
  const date = Date.parse(header);
  return Number.isNaN(date) ? null : Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function request<T>(url: string, body?: Record<string, unknown> | FormData, token?: string, method = body ? 'POST' : 'GET'): Promise<T> {
  const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
  const init: RequestInit = {
    method,
    headers: {
      Accept: 'application/json',
      ...(body && !multipart ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: multipart ? body : JSON.stringify(body) } : {}),
  };
  let response: Response;
  let retryIn: number | null = null;
  for (let attempt = 0; ; attempt += 1) {
    try {
      response = await fetch(url, init);
    } catch {
      throw new AuthApiError('Could not reach the Vanguard API. Check your connection and try again.', 0);
    }
    if (response.status !== 429) break;
    // The API did not process a rate-limited request, so sending it again is safe, even for writes.
    retryIn = retryAfterSeconds(response) ?? 2 ** attempt;
    if (attempt >= RATE_LIMIT_RETRIES || retryIn > RATE_LIMIT_MAX_WAIT_SECONDS) break;
    await wait(retryIn * 1000 + Math.random() * 400);
  }

  const responseText = await response.text();
  let payload: ApiResponse = {};
  if (responseText) {
    try {
      payload = JSON.parse(responseText) as ApiResponse;
    } catch {
      payload = response.headers.get('content-type')?.includes('text/plain')
        ? { detail: responseText }
        : {};
    }
  }

  if (!response.ok) {
    const code = apiErrorCode(payload);
    if (response.status === 401 && token && (code === 'TOKEN_EXPIRED' || code === 'AUTHENTICATION_REQUIRED') && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent<SessionExpiredDetail>(SESSION_EXPIRED_EVENT, { detail: { token, code } }));
    }
    if (response.status === 429) {
      const seconds = Math.max(1, Math.ceil(retryIn ?? 30));
      throw new AuthApiError(`Vanguard is getting a lot of requests from you right now. Please wait ${seconds} second${seconds === 1 ? '' : 's'} and try again.`, 429, apiErrorCode(payload));
    }
    throw new AuthApiError(
      apiErrorMessage(payload, payload.errors),
      response.status,
      apiErrorCode(payload),
      payload.errors,
    );
  }

  return payload as T;
}

function authRequest<T>(path: string, body?: Record<string, string>, token?: string): Promise<T> {
  return request<T>(`${AUTH_BASE_URL}/${path}`, body, token);
}

export async function register(details: {
  first_name: string; last_name: string; phone: string; gender: string; email: string; password: string;
}): Promise<void> {
  await authRequest('register', details);
}

export type OnboardingGoal = 'my_profile' | 'manage_athlete' | 'discover' | 'coach' | 'create_club_academy' | 'create_organization' | 'registrar';

export async function completeOnboarding(token: string, goal: OnboardingGoal): Promise<AuthUser> {
  const { data } = await request<{ data: AuthUser }>(`${API_BASE_URL}/api/v1/onboarding`, { goal }, token, 'PUT');
  return data;
}

export async function completeAthleteOnboarding(token: string, goal: 'my_profile' | 'manage_athlete', profile: AthleteDraftPayload): Promise<AuthUser> {
  const { data } = await request<{ data: AuthUser }>(
    `${API_BASE_URL}/api/v1/onboarding/athlete-profile`,
    { ...profile, goal },
    token,
    'POST',
  );
  return data;
}

export async function verifyEmail(token: string): Promise<void> {
  await authRequest('verify-email', { token });
}

export async function resendVerificationLink(email: string): Promise<void> {
  await authRequest('resend-verification-link', { email });
}

export async function login(email: string, password: string): Promise<string> {
  const response = await authRequest<{ data?: { access_token?: string } }>('login', { email, password });
  if (!response.data?.access_token) {
    throw new AuthApiError('The API did not return an access token after sign-in.', 200);
  }
  return response.data.access_token;
}

export async function forgotPassword(email: string): Promise<void> {
  await authRequest('forgot-password', { email });
}

export async function resetPassword(email: string, token: string, password: string): Promise<void> {
  await authRequest('reset-password', { email, token, password });
}

export async function getCurrentUser(token: string): Promise<AuthUser> {
  const { data } = await request<{ data: AuthUser }>(`${API_BASE_URL}/api/v1/me`, undefined, token);
  return data;
}

export async function logout(token: string, allDevices = false): Promise<void> {
  await request(`${AUTH_BASE_URL}/${allDevices ? 'logout-all' : 'logout'}`, undefined, token, 'POST');
}

export async function changePassword(token: string, currentPassword: string, newPassword: string): Promise<void> {
  await request<void>(`${AUTH_BASE_URL}/change-password`, {
    current_password: currentPassword,
    new_password: newPassword,
  }, token, 'PUT');
}

export function meetsPasswordPolicy(password: string): boolean {
  return password.length >= 6
    && /[a-z]/.test(password)
    && /[A-Z]/.test(password)
    && /\d/.test(password)
    && /[^A-Za-z0-9]/.test(password);
}

export function normalizeRwandanMobilePhone(input: string): string | null {
  const compact = input.trim().replace(/[\s().-]/g, '');
  const national = compact.startsWith('+250')
    ? `0${compact.slice(4)}`
    : compact.startsWith('250')
      ? `0${compact.slice(3)}`
      : compact;

  if (!/^07[2389]\d{7}$/.test(national)) return null;
  return `+250${national.slice(1)}`;
}
