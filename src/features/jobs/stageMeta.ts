import type { JobStage } from '@/types'

export interface StageMeta {
  label: string
  /** CSS colour expression for the mark that carries the stage. */
  color: string
  /** Short helper shown in the board column header. */
  hint: string
}

/**
 * Outcome stages borrow the reserved status colours — an offer really is a good
 * state and a rejection really is a bad one. Every badge ships its label beside
 * the colour, so the hue never carries the meaning alone.
 */
export const STAGE_META: Record<JobStage, StageMeta> = {
  wishlist: { label: 'Wishlist', color: 'var(--ink-muted)', hint: 'Saved, not sent' },
  applied: { label: 'Applied', color: 'var(--series-1)', hint: 'Waiting to hear back' },
  screening: { label: 'Screening', color: 'var(--series-7)', hint: 'Recruiter call stage' },
  interview: { label: 'Interview', color: 'var(--series-3)', hint: 'In the process' },
  offer: { label: 'Offer', color: 'var(--good)', hint: 'Decision time' },
  rejected: { label: 'Rejected', color: 'var(--critical)', hint: 'Closed out' },
  ghosted: { label: 'Ghosted', color: 'var(--serious)', hint: 'No reply, moved on' },
}

export const WORK_MODE_LABELS: Record<string, string> = {
  remote: 'Remote',
  hybrid: 'Hybrid',
  onsite: 'On-site',
  unknown: 'Unspecified',
}

/** Common sources offered as datalist suggestions — the field stays free text. */
export const SOURCE_SUGGESTIONS = [
  'LinkedIn',
  'Indeed',
  'Company site',
  'Referral',
  'Recruiter',
  'AngelList / Wellfound',
  'Hacker News',
  'Otta',
  'Glassdoor',
]
