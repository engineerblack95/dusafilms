import { AlertCircle, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './Button'

/**
 * Accessible inline error state for failed queries.
 * Errors are announced immediately; success/info toasts stay polite.
 */
export function ErrorState({
  message = 'Something went wrong.',
  onRetry,
  className,
}: {
  message?: string
  onRetry?: () => void
  className?: string
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center gap-4 py-12 text-center',
        className,
      )}
    >
      <AlertCircle className="h-8 w-8 text-brand-red" aria-hidden />
      <p className="text-sm text-muted-white">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RotateCcw className="h-4 w-4" aria-hidden /> Try again
        </Button>
      )}
    </div>
  )
}
