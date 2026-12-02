import { describe, expect, it } from 'vitest'

import type { Account, Target } from '@/lib/api'

import { countdown, greeting, lastSevenDays, tonight, wibMidnight } from './logic'

const now = new Date('2026-12-02T10:00:00Z') // Rabu 17.00 WIB

const account = (over: Partial<Account> = {}): Account =>
  ({
    id: 'a1',
    label: 'IG #1',
    platform: 'ig',
    connected: true,
    slots: ['19:30', '20:30'],
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    ...over,
  }) as Account

const target = (scheduled_at: string, status: Target['status'], accountId = 'a1'): Target =>
  ({ id: scheduled_at, scheduled_at, status, account: { id: accountId } }) as Target

describe('home logic', () => {
  it('greets by WIB time and counts down', () => {
    expect(greeting(now)).toBe('Selamat sore')
    expect(countdown(134 * 60_000)).toEqual([
      { value: '2', unit: 'jam' },
      { value: '14', unit: 'mnt' },
    ])
    expect(countdown(26 * 3_600_000)).toEqual([
      { value: '1', unit: 'hari' },
      { value: '2', unit: 'jam' },
    ])
  })

  it('finds WIB midnight', () => {
    expect(wibMidnight(now)).toBe('2026-12-01T17:00:00.000Z')
  })

  it('counts the last 7 WIB days', () => {
    const days = lastSevenDays(
      [
        target('2026-12-02T12:30:00Z', 'published'),
        target('2026-12-01T17:30:00Z', 'failed'), // 00.30 WIB on the 2nd
        target('2026-11-20T12:30:00Z', 'published'), // too old
      ],
      now,
    )
    expect(days).toHaveLength(7)
    expect(days.at(-1)).toMatchObject({ label: 'Rab', published: 1, failed: 1 })
  })

  it('builds tonight from slots, skipping accounts that do not post today', () => {
    const grid = tonight(
      [account(), account({ id: 'a2', weekdays: [1] }), account({ id: 'a3', connected: false })],
      [target('2026-12-02T12:30:00Z', 'queued_local')],
      now,
    )
    expect(grid.times).toEqual(['19:30', '20:30'])
    expect(grid.rows).toHaveLength(1)
    expect(grid.rows[0]?.cells.get('19:30')?.target?.status).toBe('queued_local')
    expect(grid.rows[0]?.cells.get('20:30')).toMatchObject({ target: null, past: false })
  })
})
