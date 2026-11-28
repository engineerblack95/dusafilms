import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchNotificationPreferences, fetchNotifications, updateNotificationPreference,
} from '@/api/notifications'

/** Phase 9: notification history, email preferences, and toggle mutation. */
export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
    staleTime: 60_000,
  })
}

export function useNotificationPreferences(enabled = true) {
  return useQuery({
    queryKey: ['notification-preferences'],
    queryFn: fetchNotificationPreferences,
    staleTime: 60_000,
    enabled,
  })
}

export function useUpdateNotificationPreference() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      categorySlug,
      receiveEmails,
    }: {
      categorySlug: string
      receiveEmails: boolean
    }) => updateNotificationPreference(categorySlug, receiveEmails),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-preferences'] })
    },
  })
}
