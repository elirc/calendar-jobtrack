import { useEffect } from 'react'
import { create } from 'zustand'
import { X } from 'lucide-react'
import { uid } from '@/lib/id'
import { cn } from '@/lib/cn'

export interface Toast {
  id: string
  title: string
  body?: string
  tone?: 'default' | 'reward'
  /** Milliseconds before auto-dismiss. */
  ttl?: number
}

interface ToastStore {
  items: Toast[]
  push: (toast: Omit<Toast, 'id'>) => void
  dismiss: (id: string) => void
}

export const useToasts = create<ToastStore>((set) => ({
  items: [],
  push: (toast) =>
    set((s) => ({ items: [...s.items, { ...toast, id: uid('toast') }].slice(-4) })),
  dismiss: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
}))

export function toast(input: Omit<Toast, 'id'>) {
  useToasts.getState().push(input)
}

export function ToastViewport() {
  const items = useToasts((s) => s.items)
  const dismiss = useToasts((s) => s.dismiss)

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 right-4 z-[60] flex w-72 flex-col gap-2 md:bottom-4"
    >
      {items.map((item) => (
        <ToastCard key={item.id} toast={item} onDismiss={() => dismiss(item.id)} />
      ))}
    </div>
  )
}

function ToastCard({ toast: item, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, item.ttl ?? 5000)
    return () => window.clearTimeout(timer)
  }, [item.ttl, onDismiss])

  return (
    <div
      className={cn(
        'pointer-events-auto flex items-start gap-2 rounded-xl border bg-surface p-3 shadow-lg animate-pop-in',
        item.tone === 'reward' ? 'border-transparent' : 'border-line',
      )}
      style={
        item.tone === 'reward'
          ? { boxShadow: 'inset 0 0 0 1px var(--accent), 0 8px 24px rgb(0 0 0 / 0.18)' }
          : undefined
      }
    >
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-ink">{item.title}</p>
        {item.body ? <p className="mt-0.5 text-xs text-ink-2">{item.body}</p> : null}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="shrink-0 rounded p-0.5 text-ink-muted transition hover:text-ink"
      >
        <X size={14} />
      </button>
    </div>
  )
}
