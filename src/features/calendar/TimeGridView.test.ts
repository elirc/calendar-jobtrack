import { describe, expect, it } from 'vitest'
import type { EventOccurrence } from '@/types'
import { assignLanes } from './TimeGridView'
import { makeEvent } from '@/test/factories'

const occ = (key: string): EventOccurrence => ({
  key,
  event: makeEvent({ title: key }),
  date: '2026-07-01',
  start: new Date(2026, 6, 1),
  end: new Date(2026, 6, 1),
})

describe('assignLanes', () => {
  it('keeps a single entry full width', () => {
    const [placed] = assignLanes([{ occ: occ('a'), startMin: 540, endMin: 600 }])

    expect(placed.lane).toBe(0)
    expect(placed.lanes).toBe(1)
  })

  it('splits two overlapping entries into side-by-side lanes', () => {
    const placed = assignLanes([
      { occ: occ('a'), startMin: 540, endMin: 660 },
      { occ: occ('b'), startMin: 600, endMin: 720 },
    ])

    expect(placed.map((p) => p.lane).sort()).toEqual([0, 1])
    expect(placed.every((p) => p.lanes === 2)).toBe(true)
  })

  it('reuses a lane once the earlier entry has finished', () => {
    const placed = assignLanes([
      { occ: occ('a'), startMin: 540, endMin: 600 },
      { occ: occ('b'), startMin: 600, endMin: 660 },
    ])

    expect(placed.every((p) => p.lanes === 1)).toBe(true)
  })

  it('does not narrow a quiet afternoon because the morning was busy', () => {
    const placed = assignLanes([
      { occ: occ('a'), startMin: 540, endMin: 660 },
      { occ: occ('b'), startMin: 550, endMin: 650 },
      { occ: occ('c'), startMin: 900, endMin: 960 },
    ])

    const afternoon = placed.find((p) => p.occ.key === 'c')!
    expect(afternoon.lanes).toBe(1)
  })

  it('packs three mutually overlapping entries into three lanes', () => {
    const placed = assignLanes([
      { occ: occ('a'), startMin: 540, endMin: 720 },
      { occ: occ('b'), startMin: 560, endMin: 700 },
      { occ: occ('c'), startMin: 580, endMin: 680 },
    ])

    expect(placed.every((p) => p.lanes === 3)).toBe(true)
    expect(new Set(placed.map((p) => p.lane)).size).toBe(3)
  })
})
