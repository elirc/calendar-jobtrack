import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  body?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line px-6 py-12 text-center',
        className,
      )}
    >
      <div className="rounded-full bg-surface-2 p-3 text-ink-muted">
        <Icon size={22} />
      </div>
      <div className="space-y-1">
        <p className="font-medium text-ink">{title}</p>
        {body ? <p className="max-w-sm text-sm text-ink-muted">{body}</p> : null}
      </div>
      {action}
    </div>
  )
}
