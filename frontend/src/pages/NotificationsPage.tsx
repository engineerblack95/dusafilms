import { Link } from 'react-router-dom'
import { Bell, Mail } from 'lucide-react'
import { Badge, SectionHeading, toast } from '@/components/ui'
import {
  useNotificationPreferences, useNotifications, useUpdateNotificationPreference,
} from '@/hooks/useNotifications'
import { formatTimeAgo } from '@/lib/utils'

const typeLabels: Record<string, string> = {
  new_movie: 'New movie',
  test: 'Test email',
  weekly_digest: 'Weekly digest',
}

/** /notifications — review email delivery history and genre email toggles. */
export default function NotificationsPage() {
  const history = useNotifications()
  const preferences = useNotificationPreferences()
  const update = useUpdateNotificationPreference()

  const toggle = async (categorySlug: string, receiveEmails: boolean) => {
    try {
      await update.mutateAsync({ categorySlug, receiveEmails })
      toast.success(receiveEmails ? 'Emails enabled.' : 'Emails paused.')
    } catch (error) {
      toast.apiError(error, 'Could not update that preference.')
    }
  }

  return (
    <div className="animate-fade-in space-y-10 pb-8">
      <SectionHeading
        title="Notifications"
        action={<Bell className="h-5 w-5 text-brand-red" aria-hidden />}
      />

      <section aria-label="Email preferences" className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Email preferences</h2>
          <p className="text-sm text-muted-white">
            Choose which followed genres should email you about new movies.
          </p>
        </div>

        {preferences.isLoading && (
          <div className="h-20 animate-pulse rounded-lg bg-ink-surface" aria-hidden />
        )}

        {!preferences.isLoading && preferences.data?.length === 0 && (
          <p className="rounded-lg border border-ink-border bg-ink-surface p-6 text-sm text-muted-white">
            You don&apos;t follow any genres yet.{' '}
            <Link to="/genres" className="font-semibold text-brand-red hover:underline">
              Browse genres
            </Link>
            .
          </p>
        )}

        {preferences.data && preferences.data.length > 0 && (
          <ul className="divide-y divide-ink-border overflow-hidden rounded-lg border border-ink-border bg-ink-surface">
            {preferences.data.map((pref) => (
              <li key={pref.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-pure-white">{pref.category_name}</p>
                  <p className="text-xs text-hint-white">
                    {pref.receive_emails ? 'Emails on' : 'Emails paused'}
                  </p>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-white">
                  <input
                    type="checkbox"
                    checked={pref.receive_emails}
                    disabled={update.isPending}
                    onChange={(event) => toggle(pref.category_slug, event.target.checked)}
                    aria-label={`Email me about new ${pref.category_name} movies`}
                    className="h-4 w-4 accent-red-600"
                  />
                  <Mail
                    className={
                      pref.receive_emails
                        ? 'h-4 w-4 text-brand-red'
                        : 'h-4 w-4 text-hint-white opacity-60'
                    }
                    aria-hidden
                  />
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Notification history" className="space-y-4">
        <h2 className="text-lg font-semibold">Delivery history</h2>

        {history.isLoading && (
          <div className="h-24 animate-pulse rounded-lg bg-ink-surface" aria-hidden />
        )}

        {!history.isLoading && history.data?.results.length === 0 && (
          <p className="py-10 text-center text-muted-white">No notifications logged yet.</p>
        )}

        {history.data && history.data.results.length > 0 && (
          <ul className="divide-y divide-ink-border overflow-hidden rounded-lg border border-ink-border bg-ink-surface">
            {history.data.results.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-pure-white">
                    {typeLabels[entry.notification_type] ?? entry.notification_type}
                  </p>
                  <p className="text-xs text-hint-white">
                    {entry.movie_slug ? (
                      <Link
                        to={`/movies/${entry.movie_slug}`}
                        className="hover:text-white hover:underline"
                      >
                        {entry.movie_title ?? entry.movie_slug}
                      </Link>
                    ) : (
                      entry.category_name ?? 'Account email'
                    )}
                    {' · '}
                    {formatTimeAgo(entry.sent_at)}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={entry.status === 'sent'
                    ? 'text-emerald-400'
                    : 'text-brand-red'}
                >
                  {entry.status}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
