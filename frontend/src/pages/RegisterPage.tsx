import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { UserPlus, Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { Button, Input, Label, toast } from '@/components/ui'
import { Logo } from '@/components/Logo'
import { useAuthStore } from '@/store/authStore'
import { register as registerAccount } from '@/api/auth'
import { AxiosError } from 'axios'

const schema = z
  .object({
    username: z
      .string()
      .min(3, 'At least 3 characters')
      .max(30, 'At most 30 characters')
      .regex(/^[a-zA-Z0-9_.-]+$/, 'Letters, numbers, dots, dashes and underscores only'),
    email: z.string().email('Enter a valid email address'),
    first_name: z.string().max(30, 'At most 30 characters').optional().or(z.literal('')),
    last_name: z.string().max(30, 'At most 30 characters').optional().or(z.literal('')),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    password2: z.string().min(1, 'Please confirm your password'),
  })
  .refine((v) => v.password === v.password2, {
    message: 'Passwords do not match',
    path: ['password2'],
  })
type FormValues = z.infer<typeof schema>

export default function RegisterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, hydrated, loginWithTokens } = useAuthStore()
  const [showPassword, setShowPassword] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { username: '', email: '', first_name: '', last_name: '', password: '', password2: '' },
  })

  if (hydrated && isAuthenticated) return <Navigate to={from} replace />

  const onSubmit = async (values: FormValues) => {
    setServerError(null)
    try {
      const { tokens, user } = await registerAccount({
        username: values.username,
        email: values.email,
        password: values.password,
        first_name: values.first_name || undefined,
        last_name: values.last_name || undefined,
      })
      loginWithTokens(tokens.access, tokens.refresh, user)
      toast.success(`Welcome to Dusafilms, ${user.first_name || user.username}!`)
      navigate(from, { replace: true })
    } catch (err) {
      if (err instanceof AxiosError && err.response) {
        const data = err.response.data as Record<string, unknown>
        // DRF field errors: { username: ["Username already taken."], ... }
        const fieldMap: Partial<Record<keyof FormValues, keyof FormValues>> = {
          username: 'username',
          email: 'email',
          password: 'password',
        }
        let mapped = false
        for (const [key, messages] of Object.entries(data)) {
          const target = fieldMap[key as keyof FormValues]
          if (target && Array.isArray(messages) && messages[0]) {
            setError(target, { message: String(messages[0]) })
            mapped = true
          }
        }
        if (!mapped) {
          const detail = (data as { detail?: string }).detail
          setServerError(detail ?? 'Could not create your account. Please try again.')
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
        <h1 className="mt-6 text-2xl font-bold tracking-tight">Create your account</h1>
        <p className="mt-1 text-sm text-muted-white">Free forever — build your watchlist today.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 rounded-lg border border-ink-border bg-ink-surface p-6 sm:p-8" noValidate>
        {serverError && (
          <div role="alert" className="rounded-lg border border-brand-red/40 bg-brand-red/10 px-4 py-3 text-sm text-brand-red">
            {serverError}
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="reg-first">First name (optional)</Label>
            <Input id="reg-first" autoComplete="given-name" {...register('first_name')} />
            {errors.first_name && <p className="mt-1.5 text-xs text-brand-red">{errors.first_name.message}</p>}
          </div>
          <div>
            <Label htmlFor="reg-last">Last name (optional)</Label>
            <Input id="reg-last" autoComplete="family-name" {...register('last_name')} />
            {errors.last_name && <p className="mt-1.5 text-xs text-brand-red">{errors.last_name.message}</p>}
          </div>
        </div>

        <div>
          <Label htmlFor="reg-username">Username</Label>
          <Input id="reg-username" autoComplete="username" aria-invalid={!!errors.username} {...register('username')} />
          {errors.username && <p className="mt-1.5 text-xs text-brand-red">{errors.username.message}</p>}
        </div>

        <div>
          <Label htmlFor="reg-email">Email</Label>
          <Input id="reg-email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register('email')} />
          {errors.email && <p className="mt-1.5 text-xs text-brand-red">{errors.email.message}</p>}
        </div>

        <div>
          <Label htmlFor="reg-password">Password</Label>
          <div className="relative">
            <Input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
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
          {errors.password && <p className="mt-1.5 text-xs text-brand-red">{errors.password.message}</p>}
          <p className="mt-1.5 text-xs text-hint-white">Minimum 8 characters.</p>
        </div>

        <div>
          <Label htmlFor="reg-password2">Confirm password</Label>
          <Input
            id="reg-password2"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            aria-invalid={!!errors.password2}
            {...register('password2')}
          />
          {errors.password2 && <p className="mt-1.5 text-xs text-brand-red">{errors.password2.message}</p>}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          <UserPlus className="h-5 w-5" aria-hidden />
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </Button>

        <p className="text-center text-sm text-muted-white">
          Already have an account?{' '}
          <Link to="/login" state={{ from }} className="font-semibold text-brand-red hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  )
}
