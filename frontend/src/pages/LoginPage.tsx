import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { LogIn, Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { Button, Input, Label, toast } from '@/components/ui'
import { Logo } from '@/components/Logo'
import { useAuthStore } from '@/store/authStore'
import { login } from '@/api/auth'
import { AxiosError } from 'axios'

const schema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
})
type FormValues = z.infer<typeof schema>

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, hydrated, loginWithTokens } = useAuthStore()
  const [showPassword, setShowPassword] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { username: '', password: '' } })

  // Already signed in? Skip the form.
  if (hydrated && isAuthenticated) return <Navigate to={from} replace />

  const onSubmit = async (values: FormValues) => {
    setServerError(null)
    try {
      const { tokens, user } = await login(values.username, values.password)
      loginWithTokens(tokens.access, tokens.refresh, user)
      toast.success(`Welcome back, ${user.first_name || user.username}!`)
      navigate(from, { replace: true })
    } catch (err) {
      if (err instanceof AxiosError) {
        if (err.response?.status === 401) {
          setServerError('Invalid username or password.')
        } else {
          setServerError('Could not sign in right now — is the server running?')
        }
      } else {
        setServerError('Unexpected error. Please try again.')
      }
    }
  }

  return (
    <div className="animate-fade-in mx-auto flex min-h-[70vh] max-w-md flex-col justify-center py-10">
      <div className="mb-8 text-center">
        <Logo />
        <h1 className="mt-6 text-2xl font-bold tracking-tight">Welcome back</h1>
        <p className="mt-1 text-sm text-muted-white">
          Sign in to unlock your watchlist and continue watching.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 rounded-lg border border-ink-border bg-ink-surface p-6 sm:p-8" noValidate>
        {serverError && (
          <div role="alert" className="rounded-lg border border-brand-red/40 bg-brand-red/10 px-4 py-3 text-sm text-brand-red">
            {serverError}
          </div>
        )}

        <div>
          <Label htmlFor="login-username">Username</Label>
          <Input
            id="login-username"
            autoComplete="username"
            autoFocus
            aria-invalid={!!errors.username}
            {...register('username')}
          />
          {errors.username && (
            <p className="mt-1.5 text-xs text-brand-red">{errors.username.message}</p>
          )}
        </div>

        <div>
          <Label htmlFor="login-password">Password</Label>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              aria-invalid={!!errors.password}
              className="pr-11"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-hint-white transition hover:text-white"
            >
              {showPassword ? <EyeOff className="h-5 w-5" aria-hidden /> : <Eye className="h-5 w-5" aria-hidden />}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1.5 text-xs text-brand-red">{errors.password.message}</p>
          )}
        </div>

        <div className="-mt-2 text-right">
          <Link to="/forgot-password" className="text-xs font-semibold text-brand-red hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          <LogIn className="h-5 w-5" aria-hidden />
          {isSubmitting ? 'Signing in…' : 'Sign In'}
        </Button>

        <p className="text-center text-sm text-muted-white">
          New to Dusafilms?{' '}
          <Link to="/register" state={{ from }} className="font-semibold text-brand-red hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </div>
  )
}
