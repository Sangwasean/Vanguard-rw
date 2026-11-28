import { API_BASE_URL, request } from './auth';
import type { NotifCategory, Notification, Prefs } from './notifications';

const ME = `${API_BASE_URL}/api/v1/me`;

export interface NotificationPage {
  data: Notification[];
  meta: { current_page: number; last_page: number; per_page: number; total: number; unread_count: number };
}

export function listNotifications(token: string, page = 1): Promise<NotificationPage> {
  return request(`${ME}/notifications?per_page=50${page > 1 ? `&page=${page}` : ''}`, undefined, token);
}

export async function markNotificationRead(token: string, id: string): Promise<void> {
  await request(`${ME}/notifications/${encodeURIComponent(id)}/read`, undefined, token, 'POST');
}

export async function markAllNotificationsRead(token: string): Promise<void> {
  await request(`${ME}/notifications/read-all`, undefined, token, 'POST');
}

export async function dismissNotification(token: string, id: string): Promise<void> {
  await request(`${ME}/notifications/${encodeURIComponent(id)}`, undefined, token, 'DELETE');
}

export async function getNotificationPreferences(token: string): Promise<Prefs> {
  const { data } = await request<{ data: Prefs }>(`${ME}/notification-preferences`, undefined, token);
  return data;
}

export async function updateNotificationPreference(token: string, category: NotifCategory, email: boolean): Promise<Prefs> {
  const { data } = await request<{ data: Prefs }>(`${ME}/notification-preferences`, { [category]: { email } }, token, 'PUT');
  return data;
}

/** Downloads everything the API stores about the signed-in user as a JSON file. */
export async function downloadMyData(token: string): Promise<void> {
  const data = await request<Record<string, unknown>>(`${ME}/export`, undefined, token);
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'vanguard-my-data.json';
  link.click();
  URL.revokeObjectURL(url);
}

/** Permanently deletes the account and every athlete profile it manages. */
export async function deleteMyAccount(token: string, password: string): Promise<void> {
  await request(ME, { password }, token, 'DELETE');
}

/** Permanently deletes one athlete profile the user owns. */
export async function deleteAthleteProfile(token: string, slug: string): Promise<void> {
  await request(`${API_BASE_URL}/api/v1/athletes/${encodeURIComponent(slug)}`, undefined, token, 'DELETE');
}
