import proj4, { type Converter } from 'proj4'

/**
 * Projected CRSs the app can calculate in. qOLS calculates in the QGIS project CRS (any projected
 * one), so besides UTM WGS84 we support the Colombian MAGNA-SIRGAS systems used for aerodrome data.
 * proj4 strings and areas of use come from the EPSG database (`projinfo EPSG:xxxx`).
 */
interface CrsDef {
  name: string
  proj: string
  /** Area of use in WGS84: [minLon, minLat, maxLon, maxLat]. */
  area: [number, number, number, number]
}

const MAGNA_BOGOTA_ORIGIN = '+lat_0=4.59620041666667 +k=1 +x_0=1000000 +y_0=1000000 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs'

const COLOMBIA: Record<number, CrsDef> = {
  3114: { name: 'MAGNA-SIRGAS / Colombia Far West zone', proj: `+proj=tmerc +lon_0=-80.0775079166667 ${MAGNA_BOGOTA_ORIGIN}`, area: [-79.1, 1.23, -78.58, 2.48] },
  3115: { name: 'MAGNA-SIRGAS / Colombia West zone', proj: `+proj=tmerc +lon_0=-77.0775079166667 ${MAGNA_BOGOTA_ORIGIN}`, area: [-78.59, 0.03, -75.58, 10.21] },
  3116: { name: 'MAGNA-SIRGAS / Colombia Bogota zone', proj: `+proj=tmerc +lon_0=-74.0775079166667 ${MAGNA_BOGOTA_ORIGIN}`, area: [-75.59, -2.51, -72.58, 11.82] },
  3117: { name: 'MAGNA-SIRGAS / Colombia East Central zone', proj: `+proj=tmerc +lon_0=-71.0775079166667 ${MAGNA_BOGOTA_ORIGIN}`, area: [-72.59, -4.23, -69.58, 12.52] },
  3118: { name: 'MAGNA-SIRGAS / Colombia East zone', proj: `+proj=tmerc +lon_0=-68.0775079166667 ${MAGNA_BOGOTA_ORIGIN}`, area: [-69.59, -2.25, -66.87, 6.31] },
  9377: { name: 'MAGNA-SIRGAS 2018 / Origen-Nacional (CTM12)', proj: '+proj=tmerc +lat_0=4 +lon_0=-73 +k=0.9992 +x_0=5000000 +y_0=2000000 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs', area: [-84.77, -4.23, -66.87, 15.51] },
}

/** How far outside its official area of use a point may fall before it is rejected (degrees). */
const AREA_TOLERANCE_DEG = 1

export function crsDef(wkid: number): CrsDef | null {
  const north = wkid >= 32601 && wkid <= 32660
  const south = wkid >= 32701 && wkid <= 32760
  if (north || south) {
    const zone = wkid - (north ? 32600 : 32700)
    const lon0 = zone * 6 - 183
    return {
      name: `WGS 84 / UTM zone ${zone}${north ? 'N' : 'S'}`,
      proj: `+proj=utm +zone=${zone}${south ? ' +south' : ''} +datum=WGS84 +units=m +no_defs`,
      area: [lon0 - 3, north ? 0 : -80, lon0 + 3, north ? 84 : 0],
    }
  }
  return COLOMBIA[wkid] ?? null
}

export function isSupportedWkid(wkid: number): boolean {
  return crsDef(wkid) !== null
}

export const SUPPORTED_CRS_HINT = 'UTM WGS 84 (EPSG:326xx / 327xx) or MAGNA-SIRGAS (EPSG:3114–3118, 9377)'

/** One projected ↔ WGS84 converter per CRS, built once: parsing the proj string per point is costly. */
const converters = new Map<number, Converter>()
function converter(wkid: number): Converter {
  let c = converters.get(wkid)
  if (!c) {
    const def = crsDef(wkid)
    if (!def) throw new Error(`Unsupported CRS EPSG:${wkid}. Supported: ${SUPPORTED_CRS_HINT}.`)
    c = proj4(def.proj, 'WGS84')
    converters.set(wkid, c)
  }
  return c
}

/** Convert a projected point (metres, in `wkid`) to [longitude, latitude]. */
export function projectedToWGS84(x: number, y: number, wkid: number): [number, number] {
  return converter(wkid).forward([x, y]) as [number, number]
}

/**
 * Why the point cannot be in `wkid`, or null if it plausibly is. Catches coordinates written in one
 * CRS but labelled with another: they reproject silently to the wrong place on Earth.
 */
export function implausibleReason(x: number, y: number, wkid: number): string | null {
  const def = crsDef(wkid)
  if (!def) return `EPSG:${wkid} is not supported. Use ${SUPPORTED_CRS_HINT}.`
  const [lng, lat] = projectedToWGS84(x, y, wkid)
  const [minLon, minLat, maxLon, maxLat] = def.area
  const t = AREA_TOLERANCE_DEG
  if (Number.isFinite(lng) && Number.isFinite(lat) && lng >= minLon - t && lng <= maxLon + t && lat >= minLat - t && lat <= maxLat + t) {
    return null
  }
  const where = Number.isFinite(lng) && Number.isFinite(lat) ? `lon ${lng.toFixed(3)}, lat ${lat.toFixed(3)}` : 'an invalid position'
  return `(${x.toFixed(1)}, ${y.toFixed(1)}) falls at ${where}, outside the area of EPSG:${wkid} (${def.name}). The coordinates are probably in another CRS.`
}

/**
 * Convert WGS84 [lng, lat] to UTM projected coordinates.
 * Auto-detects the UTM zone from the longitude and returns the EPSG WKID. Pass `inWkid` for the
 * other points of a runway: all of them must be in one zone, even across a zone boundary.
 */
export function wgs84ToUTM(lng: number, lat: number, inWkid?: number): { x: number; y: number; wkid: number } {
  const zone = Math.floor((lng + 180) / 6) + 1
  const wkid = inWkid ?? (lat >= 0 ? 32600 + zone : 32700 + zone)
  const [x, y] = converter(wkid).inverse([lng, lat]) as [number, number]
  return { x, y, wkid }
}
