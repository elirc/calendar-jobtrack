import type { Category } from '@/types'

/** Categories live on the validated 8-slot categorical palette, never free hex. */
export function slotColor(slot: number): string {
  const n = ((Math.round(slot) - 1) % 8 + 8) % 8 + 1
  return `var(--series-${n})`
}

export function categoryColor(categories: Category[], id: string): string {
  const found = categories.find((c) => c.id === id)
  return slotColor(found?.slot ?? 1)
}

export function categoryName(categories: Category[], id: string): string {
  return categories.find((c) => c.id === id)?.name ?? 'Uncategorised'
}

/** A quiet wash of the category colour, resolved against the current surface. */
export function washOf(color: string, amount = 14): string {
  return `color-mix(in oklab, ${color} ${amount}%, var(--surface))`
}

export const SLOT_CHOICES = [1, 2, 3, 4, 5, 6, 7, 8]
