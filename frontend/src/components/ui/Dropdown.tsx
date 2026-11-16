import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export interface DropdownItem {
  label: string
  onSelect: () => void
  /** Tailwind text color, e.g. 'text-brand-red' for destructive items */
  className?: string
}

/**
 * Lightweight dark dropdown. Renders a trigger and an absolutely
 * positioned menu; closes on outside click or Escape.
 */
export function Dropdown({
  trigger,
  items,
  align = 'left',
  className,
}: {
  trigger: React.ReactNode
  items: DropdownItem[]
  align?: 'left' | 'right'
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-center rounded-lg transition-colors duration-200 focus-visible:outline-brand-red"
      >
        {trigger}
      </button>
      {open && (
        <div
          role="menu"
          className={cn(
            'absolute z-40 mt-2 min-w-48 overflow-hidden rounded-lg border border-ink-border bg-ink-elevated py-1 shadow-card-hover',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {items.map((item) => (
            <button
              key={item.label}
              role="menuitem"
              onClick={() => {
                setOpen(false)
                item.onSelect()
              }}
              className={cn(
                'flex w-full items-center px-4 py-2.5 text-left text-sm text-muted-white transition-colors duration-150',
                'hover:bg-white/5 hover:text-white',
                item.className,
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
