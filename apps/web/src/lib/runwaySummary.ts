import { dist2d, type RunwayInput } from '@ols/geometry'
import { projectedToWGS84 } from '@/map/projection'

const RAD = Math.PI / 180

/** Length (m) and true bearing (°) of the runway in its landing direction. */
export function runwaySummary(runway: RunwayInput, wkid: number): { lengthM: number; bearingDeg: number } {
  const ends = [runway.centerlineStart, runway.centerlineEnd]
  if (runway.direction === -1) ends.reverse()
  const [[lon1, lat1], [lon2, lat2]] = ends.map((p) => projectedToWGS84(p.x, p.y, wkid).map((d) => d * RAD))
  const y = Math.sin(lon2 - lon1) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(lon2 - lon1)
  const bearing = (Math.atan2(y, x) / RAD + 360) % 360
  return { lengthM: Math.round(dist2d(runway.centerlineStart, runway.centerlineEnd)), bearingDeg: Math.round(bearing) % 360 }
}
