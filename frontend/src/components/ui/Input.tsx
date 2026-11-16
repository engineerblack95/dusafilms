import { cn } from '@/lib/utils'

const fieldClasses =
  'w-full rounded-lg border border-ink-border bg-ink-surface px-4 py-3 text-sm text-pure-white ' +
  'placeholder:text-hint-white transition-colors duration-200 ' +
  'hover:border-hint-white/50 focus:border-brand-red focus:outline-none disabled:opacity-50'

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return <input className={cn(fieldClasses, className)} {...props} />
}

export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea className={cn(fieldClasses, 'min-h-28 resize-y', className)} {...props} />
}

export function Select({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <select className={cn(fieldClasses, 'appearance-none pr-10 [&>option]:bg-ink-elevated', className)} {...props}>
      {children}
    </select>
  )
}

export function Label({ className, ...props }: React.ComponentProps<'label'>) {
  return (
    <label
      className={cn('mb-2 block text-sm font-medium text-muted-white', className)}
      {...props}
    />
  )
}
