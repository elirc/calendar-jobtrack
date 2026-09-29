import { Repeat } from 'lucide-react'
import type { EventOccurrence } from '@/types'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/date'
import { washOf } from './colors'

interface EventChipProps {
  occ: EventOccurrence
  color: string
  use24Hour: boolean
  onOpen: (occ: EventOccurrence) => void
  onDragStart?: (occ: EventOccurrence) => void
  /** Render as a filled bar (all-day / multi-day) instead of a dotted line item. */
  filled?: boolean
  className?: string
}

export function EventChip({
  occ,
  color,
  use24Hour,
  onOpen,
  onDragStart,
  filled = false,
  className,
}: EventChipProps) {
  const title = occ.event.title.trim() || 'Untitled'

  return (
    <button
      type="button"
      draggable={Boolean(onDragStart)}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', occ.key)
        onDragStart?.(occ)
      }}
      onClick={(e) => {
        e.stopPropagation()
        onOpen(occ)
      }}
      title={`${title}${occ.event.location ? ` · ${occ.event.location}` : ''}`}
      className={cn(
        'group flex w-full items-center gap-1.5 rounded px-1.5 py-0.5 text-left text-[11px] leading-tight transition',
        filled ? 'font-medium' : 'hover:bg-surface-2',
        className,
      )}
      style={
        filled
          ? { background: washOf(color, 18), boxShadow: `inset 2px 0 0 0 ${color}` }
          : undefined
      }
    >
      {filled ? null : (
        <span
          aria-hidden
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ background: color }}
        />
      )}
      {!filled && !occ.event.allDay ? (
        <span className="shrink-0 text-ink-muted tabular">
          {formatTime(occ.start, use24Hour)}
        </span>
      ) : null}
      <span className="truncate text-ink">{title}</span>
      {occ.event.recurrence ? (
        <Repeat size={9} className="ml-auto shrink-0 text-ink-muted" aria-label="Repeats" />
      ) : null}
    </button>
  )
}
