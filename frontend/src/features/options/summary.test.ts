import { describe, expect, it } from 'vitest'

import { optionSummary } from './summary'

describe('optionSummary', () => {
  it('describes what was chosen', () => {
    expect(optionSummary('youtube', {})).toBe('Publik')
    expect(optionSummary('youtube', { privacy: 'unlisted', madeForKids: false })).toBe(
      'Tidak publik · Bukan untuk anak',
    )
    expect(
      optionSummary('ig', { trialReelGraduationStrategy: 'manual', collaborators: ['a'] }),
    ).toBe('Trial Reel · 1 kolaborator')
    expect(optionSummary('tiktok', {})).toBe('Bawaan')
  })
})
