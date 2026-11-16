import { cn } from '@/lib/utils'

interface TabItem<T extends string> {
  value: T
  label: React.ReactNode
}

/** Controlled pill tabs (dark theme, red active indicator). */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: TabItem<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <div
      role="tablist"
      className={cn('inline-flex items-center gap-1 rounded-full border border-ink-border bg-ink-surface p-1', className)}
    >
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'rounded-full px-4 py-2 text-sm font-medium transition-all duration-200',
              active
                ? 'bg-brand-red text-white shadow-red-glow-sm'
                : 'text-muted-white hover:text-white hover:bg-white/5',
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
