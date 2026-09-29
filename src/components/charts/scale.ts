/**
 * Round an axis up to a clean maximum and produce evenly spaced ticks.
 * Axis ticks carry every value that is not directly labelled, so they need to
 * land on numbers a reader can hold in their head.
 */
export function niceScale(maxValue: number, targetTicks = 4): { max: number; ticks: number[] } {
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    return { max: 1, ticks: [0, 1] }
  }

  const rough = maxValue / targetTicks
  const magnitude = Math.pow(10, Math.floor(Math.log10(rough)))
  const normalised = rough / magnitude
  const step = (normalised <= 1 ? 1 : normalised <= 2 ? 2 : normalised <= 5 ? 5 : 10) * magnitude

  const max = Math.ceil(maxValue / step) * step
  const ticks: number[] = []
  for (let v = 0; v <= max + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000)
  return { max, ticks }
}

/** 1,284 → "1,284"; 12,900 → "12.9K". Keeps big values from crowding an axis. */
export function compactNumber(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (abs >= 10_000) return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}K`
  return value.toLocaleString()
}

export function percent(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`
}

/** Thin a label list so ticks never collide: keeps roughly `keep` of them. */
export function labelStride(count: number, keep = 8): number {
  return Math.max(1, Math.ceil(count / keep))
}
