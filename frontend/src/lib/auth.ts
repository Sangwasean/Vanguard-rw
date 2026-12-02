import type { AthleteDraftPayload } from './wizard';

export interface AuthUser {
  id: number | string;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  phone?: string | null;
  gender?: string | null;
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

export async function request<T>(url: string, body?: Record<string, unknown> | FormData, token?: string, method = body ? 'POST' : 'GET'): Promise<T> {
  const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body && !multipart ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: multipart ? body : JSON.stringify(body) } : {}),
    });
  } catch {
    throw new AuthApiError('Could not reach the Vanguard API. Check your connection and try again.', 0);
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
