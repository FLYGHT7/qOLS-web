import { describe, expect, it } from 'vitest'
import { formatAngle, parseAngle } from './dms'

const TONCONTIN_LAT = 14 + 3 / 60 + 10.4 / 3600

describe('parseAngle', () => {
  it.each([
    `14°03'10.4"N`,
    '14 03 10.4 N',
    '140310.4N', // AIP compact form
    'N 14° 03′ 10.4″',
    `14.052889`,
  ])('reads latitude %s', (text) => {
    expect(parseAngle(text, 'lat')).toBeCloseTo(TONCONTIN_LAT, 5)
  })

  it('reads longitudes, west and south negative', () => {
    expect(parseAngle('0871312W', 'lon')).toBeCloseTo(-(87 + 13 / 60 + 12 / 3600), 6)
    expect(parseAngle('-87.22', 'lon')).toBeCloseTo(-87.22, 6)
    expect(parseAngle('13 32 S', 'lat')).toBeCloseTo(-(13 + 32 / 60), 6)
    expect(parseAngle('13°32\'3,5"S', 'lat')).toBeCloseTo(-(13 + 32 / 60 + 3.5 / 3600), 6)
  })

  it.each([
    ['', 'lat'],
    ['abc', 'lat'],
    ['14 61 00 N', 'lat'], // minutes out of range
    ['14 03 60 N', 'lat'],
    ['91 00 00 N', 'lat'],
    ['14 03 10 W', 'lat'], // wrong hemisphere letter for a latitude
    ['87 13 12 N', 'lon'],
    ['-14 03 10 S', 'lat'], // sign and letter together are ambiguous
  ] as const)('rejects %s as %s', (text, axis) => {
    expect(parseAngle(text, axis)).toBeNull()
  })
})

describe('formatAngle', () => {
  it('writes degrees-minutes-seconds that parse back', () => {
    expect(formatAngle(TONCONTIN_LAT, 'lat')).toBe(`14°03'10.4"N`)
    expect(formatAngle(-87.22, 'lon')).toBe(`087°13'12.0"W`)
    expect(formatAngle(-13.9999999, 'lat')).toBe(`14°00'00.0"S`)
  })
})
