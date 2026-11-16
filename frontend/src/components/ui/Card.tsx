import { cn } from '@/lib/utils'

export function Card({
  className,
  interactive = false,
  children,
  ...props
}: React.ComponentProps<'div'> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-lg border border-ink-border bg-ink-surface transition-all duration-200 ease-out',
        interactive &&
          'cursor-pointer hover:-translate-y-1 hover:border-hint-white/40 hover:shadow-card-hover',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardBody({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('p-5', className)} {...props} />
}
