import proj4, { type Converter } from 'proj4'

/** Build a proj4 UTM projection string from an EPSG WKID (e.g. 32618 → UTM 18N). */
function utmProjString(wkid: number): string {
  if (wkid >= 32601 && wkid <= 32660) {
    return `+proj=utm +zone=${wkid - 32600} +datum=WGS84 +units=m +no_defs`
  }
  if (wkid >= 32701 && wkid <= 32760) {
    return `+proj=utm +zone=${wkid - 32700} +south +datum=WGS84 +units=m +no_defs`
  }
  throw new Error(`Unsupported WKID ${wkid}. Only UTM WGS84 zones (326xx / 327xx) are supported.`)
}

/** One UTM ↔ WGS84 converter per zone, built once: parsing the proj string on every point is costly. */
const converters = new Map<number, Converter>()
function utmConverter(wkid: number): Converter {
  let c = converters.get(wkid)
  if (!c) {
    c = proj4(utmProjString(wkid), 'WGS84')
    converters.set(wkid, c)
  }
  return c
}

/** Convert a projected UTM point to [longitude, latitude]. */
export function utmToWGS84(x: number, y: number, wkid: number): [number, number] {
  return utmConverter(wkid).forward([x, y]) as [number, number]
}

/**
 * Convert WGS84 [lng, lat] to UTM projected coordinates.
 * Auto-detects the UTM zone from the longitude and returns the EPSG WKID.
 */
export function wgs84ToUTM(lng: number, lat: number): { x: number; y: number; wkid: number } {
  const zone = Math.floor((lng + 180) / 6) + 1
  const wkid = lat >= 0 ? 32600 + zone : 32700 + zone
  const [x, y] = utmConverter(wkid).inverse([lng, lat]) as [number, number]
  return { x, y, wkid }
}
