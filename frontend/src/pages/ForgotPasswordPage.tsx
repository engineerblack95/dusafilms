import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import { ArrowLeft, Mail } from 'lucide-react'
import { Button, Input, Label, toast } from '@/components/ui'
import { Logo } from '@/components/Logo'
import { requestPasswordReset } from '@/api/auth'

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
})
type FormValues = z.infer<typeof schema>

/** /forgot-password — public request form for a signed reset link. */
export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  })

  const onSubmit = async (values: FormValues) => {
    try {
      await requestPasswordReset(values)
      setSent(true)
    } catch (error) {
      toast.apiError(error, 'Could not request a reset link right now.')
    }
  }

  return (
    <div className="animate-fade-in mx-auto flex min-h-[70vh] max-w-md flex-col justify-center py-10">
      <div className="mb-8 text-center">
        <Logo />
        <h1 className="mt-6 text-2xl font-bold tracking-tight">Reset your password</h1>
        <p className="mt-1 text-sm text-muted-white">
          Enter your email and we&apos;ll send you a link to choose a new one.
        </p>
      </div>

      {sent ? (
        <div className="space-y-4 rounded-lg border border-ink-border bg-ink-surface p-6 text-center sm:p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-red/10 text-brand-red">
            <Mail className="h-6 w-6" aria-hidden />
          </span>
          <h2 className="text-lg font-bold text-pure-white">Check your inbox</h2>
          <p className="text-sm text-muted-white">
            If an account exists for that email, a reset link has been sent.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-red hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 rounded-lg border border-ink-border bg-ink-surface p-6 sm:p-8" noValidate>
          <div>
            <Label htmlFor="forgot-email">Email address</Label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              autoFocus
              aria-invalid={!!errors.email}
              {...register('email')}
            />
            {errors.email && (
              <p className="mt-1.5 text-xs text-brand-red">{errors.email.message}</p>
            )}
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            <Mail className="h-5 w-5" aria-hidden />
            {isSubmitting ? 'Sending…' : 'Send reset link'}
          </Button>

          <p className="text-center text-sm text-muted-white">
            <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-brand-red hover:underline">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Back to sign in
            </Link>
          </p>
        </form>
      )}
    </div>
  )
}
