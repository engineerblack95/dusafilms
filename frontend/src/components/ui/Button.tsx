import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

type Variant = 'primary' | 'secondary' | 'ghost'
type Size = 'sm' | 'md' | 'lg'

const variantClasses: Record<Variant, string> = {
  // Red is reserved for primary CTAs — never large backgrounds
  primary:
    'bg-brand-red text-white hover:bg-brand-red-dark hover:shadow-red-glow active:bg-brand-red-dark',
  secondary:
    'border border-ink-border bg-white/5 text-pure-white hover:border-brand-red/60 hover:bg-brand-red/10',
  ghost: 'text-muted-white hover:text-pure-white hover:bg-white/5',
}

const sizeClasses: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-5 text-sm', // 44px tap target
  lg: 'h-12 px-7 text-base',
}

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant
  size?: Size
}

export function Button({ variant = 'primary', size = 'md', className, ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold',
        'transition-all duration-200 ease-out',
        'disabled:pointer-events-none disabled:opacity-50',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  )
}
