import { describe, expect, it } from 'vitest'

import { pageHref, parsePage } from './route'

describe('parsePage', () => {
  it('reads known pages from the hash', () => {
    expect(parsePage('#/antrian')).toBe('antrian')
    expect(parsePage('#perhatian')).toBe('perhatian')
    expect(parsePage(pageHref('akun'))).toBe('akun')
  })

  it('falls back to Beranda', () => {
    expect(parsePage('')).toBe('beranda')
    expect(parsePage('#/toString')).toBe('beranda')
    expect(parsePage('#/nope')).toBe('beranda')
  })
})
