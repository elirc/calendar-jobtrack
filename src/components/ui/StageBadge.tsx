import type { JobStage } from '@/types'
import { STAGE_META } from '@/features/jobs/stageMeta'
import { cn } from '@/lib/cn'

/** Stage identity: a coloured dot beside text in an ink token — never coloured text. */
export function StageBadge({ stage, className }: { stage: JobStage; className?: string }) {
  const meta = STAGE_META[stage]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-ink-2',
        className,
      )}
    >
      <span
        aria-hidden
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ background: meta.color }}
      />
      {meta.label}
    </span>
  )
}
