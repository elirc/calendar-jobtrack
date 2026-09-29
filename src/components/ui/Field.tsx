import type { ComponentPropsWithRef, ReactNode } from 'react'
import { useId } from 'react'
import { cn } from '@/lib/cn'

const CONTROL =
  'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted ' +
  'transition focus:border-accent focus:outline-none disabled:opacity-50'

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: ReactNode
  hint?: ReactNode
  children: (id: string) => ReactNode
  className?: string
}) {
  const id = useId()
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="block text-[13px] font-medium text-ink-2">
        {label}
      </label>
      {children(id)}
      {hint ? <p className="text-xs text-ink-muted">{hint}</p> : null}
    </div>
  )
}

export function TextInput({ className, ...props }: ComponentPropsWithRef<'input'>) {
  return <input {...props} className={cn(CONTROL, className)} />
}

export function Select({ className, ...props }: ComponentPropsWithRef<'select'>) {
  return <select {...props} className={cn(CONTROL, 'cursor-pointer pr-8', className)} />
}

export function TextArea({ className, ...props }: ComponentPropsWithRef<'textarea'>) {
  return <textarea {...props} className={cn(CONTROL, 'resize-y leading-relaxed', className)} />
}

export function Checkbox({
  label,
  className,
  ...props
}: ComponentPropsWithRef<'input'> & { label: ReactNode }) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-2.5 text-sm text-ink select-none',
        className,
      )}
    >
      <input
        type="checkbox"
        {...props}
        className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent)]"
      />
      <span>{label}</span>
    </label>
  )
}
