import { api } from './client'
import type { NotificationLogEntry, NotificationPreference, Paginated } from '@/types'

/** Phase 9: JWT-protected notification history and preferences. */

export async function fetchNotifications(): Promise<Paginated<NotificationLogEntry>> {
  const { data } = await api.get('/notifications/')
  return data
}

export async function fetchNotificationPreferences(): Promise<NotificationPreference[]> {
  const { data } = await api.get('/notifications/preferences/')
  return data
}

export async function updateNotificationPreference(
  categorySlug: string,
  receiveEmails: boolean,
): Promise<NotificationPreference> {
  const { data } = await api.patch('/notifications/preferences/', {
    category_slug: categorySlug,
    receive_emails: receiveEmails,
  })
  return data
}
