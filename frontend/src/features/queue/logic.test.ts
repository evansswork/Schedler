import { describe, expect, it } from 'vitest'

import { groupByDay, isTodayWIB, withSlots } from './logic'

// 2 Dec 2026, 10.00 WIB
const now = new Date('2026-12-02T03:00:00Z')
const at = (scheduled_at: string) => ({ scheduled_at })

describe('groupByDay', () => {
  it('groups by WIB day, keeping order and naming nearby days', () => {
    const groups = groupByDay(
      [
        at('2026-12-02T12:30:00Z'), // 19.30 WIB today
        at('2026-12-02T17:30:00Z'), // 00.30 WIB tomorrow (UTC date is still today)
        at('2026-12-03T13:30:00Z'), // 20.30 WIB tomorrow
        at('2026-12-05T12:30:00Z'),
      ],
      now,
    )
    expect(groups.map((g) => [g.near, g.items.length])).toEqual([
      ['Hari ini', 1],
      ['Besok', 2],
      [null, 1],
    ])
    expect(groups[2]?.date).toBe('Sabtu, 5 Des')
  })

  it('names yesterday for published posts', () => {
    expect(groupByDay([at('2026-12-01T14:00:00Z')], now)[0]?.near).toBe('Kemarin')
  })
})

describe('isTodayWIB', () => {
  it('uses the WIB date, not UTC', () => {
    expect(isTodayWIB('2026-12-01T17:30:00Z', now)).toBe(true) // 00.30 WIB on the 2nd
    expect(isTodayWIB('2026-12-02T17:30:00Z', now)).toBe(false)
  })
})

describe('withSlots', () => {
  it('interleaves empty slots with posts by time', () => {
    const items = withSlots(
      [at('2026-12-02T13:30:00Z'), at('2026-12-02T12:30:00Z')],
      ['2026-12-02T14:30:00Z', '2026-12-02T12:00:00Z'],
    )
    expect(items.map((i) => [i.kind, i.scheduled_at.slice(11, 16)])).toEqual([
      ['slot', '12:00'],
      ['post', '12:30'],
      ['post', '13:30'],
      ['slot', '14:30'],
    ])
  })
})
