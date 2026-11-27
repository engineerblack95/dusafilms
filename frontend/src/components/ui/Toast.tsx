import { create } from 'zustand'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/apiErrors'

type ToastType = 'success' | 'error' | 'info'

interface ToastItem {
  id: number
  type: ToastType
  message: string
}

interface ToastState {
  toasts: ToastItem[]
  push: (type: ToastType, message: string) => void
  dismiss: (id: number) => void
}

let nextId = 1

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (type, message) => {
    const id = nextId++
    set((s) => ({ toasts: [...s.toasts, { id, type, message }] }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4000)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

/** Imperative helpers: toast.success('Saved'), toast.apiError(err, 'Could not save.') */
export const toast = {
  success: (msg: string) => useToastStore.getState().push('success', msg),
  error: (msg: string) => useToastStore.getState().push('error', msg),
  info: (msg: string) => useToastStore.getState().push('info', msg),
  apiError: (
    error: unknown,
    fallback = 'Something went wrong. Please try again.',
  ) => useToastStore.getState().push('error', getApiErrorMessage(error, fallback)),
}

const iconClasses = {
  success: 'text-brand-red-glow',
  error: 'text-brand-red',
  info: 'text-muted-white',
}

const icons = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
}

/** Renders all toasts bottom-right. Mount once in App. */
export function Toaster() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismiss)

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 flex-col gap-2"
      role="region"
      aria-label="Notifications"
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = icons[t.type]
          const isError = t.type === 'error'
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="pointer-events-auto flex items-start gap-3 rounded-lg border border-ink-border bg-ink-elevated p-4 shadow-card-hover"
              role={isError ? 'alert' : 'status'}
              aria-live={isError ? 'assertive' : 'polite'}
              aria-atomic="true"
              onClick={() => dismiss(t.id)}
            >
              <Icon
                className={cn('mt-0.5 h-5 w-5 shrink-0', iconClasses[t.type])}
                aria-hidden
              />
              <p className="min-w-0 flex-1 text-sm text-pure-white">{t.message}</p>
              <button
                type="button"
                aria-label="Dismiss notification"
                className="shrink-0 rounded p-1 text-hint-white transition hover:bg-white/10 hover:text-pure-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-red"
                onClick={(event) => {
                  event.stopPropagation()
                  dismiss(t.id)
                }}
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
