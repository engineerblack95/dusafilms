import { useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * CSS-driven tooltip on hover/focus. Wrap any element.
 * Position: top by default, small dark panel with border.
 */
export function Tooltip({
  label,
  children,
  side = 'top',
  className,
}: {
  label: string
  children: React.ReactNode
  side?: 'top' | 'bottom'
  className?: string
}) {
  const [visible, setVisible] = useState(false)

  const positionClasses = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  }

  return (
    <span
      className={cn('relative inline-flex', className)}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && (
        <span
          role="tooltip"
          className={cn(
            'pointer-events-none absolute z-50 whitespace-nowrap rounded-md border border-ink-border bg-ink-elevated px-2.5 py-1.5 text-xs font-medium text-pure-white shadow-card-hover',
            positionClasses[side],
          )}
        >
          {label}
        </span>
      )}
    </span>
  )
}
