import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Bookmark, History, LogOut, Shield, User } from 'lucide-react'
import { api } from '@/api/client'
import { useAuthStore } from '@/store/authStore'
import { toast } from '@/components/ui/Toast'
import type { Paginated, WatchLaterEntry, WatchProgressEntry } from '@/types'

export default function ProfilePage() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

  const { data: watchlist } = useQuery({
    queryKey: ['watch-later'],
    queryFn: async () => (await api.get<Paginated<WatchLaterEntry>>('/watch-later/')).data,
  })
  const { data: progress } = useQuery({
    queryKey: ['progress'],
    queryFn: async () => (await api.get<Paginated<WatchProgressEntry>>('/progress/')).data,
  })

  if (!user) return null // ProtectedRoute guarantees a user

  const handleLogout = () => {
    logout()
    toast.info('Signed out.')
    navigate('/')
  }

  const stats = [
    { icon: Bookmark, label: 'In watchlist', value: watchlist?.count ?? 0 },
    { icon: History, label: 'Titles in progress', value: progress?.count ?? 0 },
  ]

  return (
    <div className="animate-fade-in mx-auto max-w-2xl space-y-8 py-4">
      {/* Identity card */}
      <Card>
        <CardBody className="flex flex-col items-center gap-5 p-8 text-center sm:flex-row sm:text-left">
          <Avatar src={user.avatar_url} name={user.username} size="lg" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <h1 className="truncate text-2xl font-bold tracking-tight">
                {user.first_name || user.username}
              </h1>
              {user.is_staff && (
                <Badge variant="genre" className="gap-1">
                  <Shield className="h-3 w-3" aria-hidden /> Staff
                </Badge>
              )}
            </div>
            <p className="flex items-center justify-center gap-2 text-sm text-muted-white sm:justify-start">
              <User className="h-4 w-4" aria-hidden /> @{user.username}
            </p>
            <p className="truncate text-sm text-hint-white">{user.email || 'No email on file'}</p>
          </div>
        </CardBody>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        {stats.map(({ icon: Icon, label, value }) => (
          <Card key={label} interactive onClick={() => navigate(label === 'In watchlist' ? '/watchlist' : '/continue-watching')}>
            <CardBody className="flex items-center gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-red/10 text-brand-red">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="text-2xl font-bold tabular-nums">{value}</p>
                <p className="text-xs text-muted-white">{label}</p>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Sign out */}
      <div className="flex justify-center">
        <Button variant="secondary" size="lg" onClick={handleLogout}>
          <LogOut className="h-5 w-5" aria-hidden /> Sign out
        </Button>
      </div>
    </div>
  )
}
