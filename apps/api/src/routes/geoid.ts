import { Router } from 'express'
import { z } from 'zod'
import { meanSeaLevel } from 'egm96-universal'

/**
 * GET /api/geoid?lat=&lon= → { undulationM }
 *
 * EGM96 geoid undulation N: ellipsoidal height = AMSL height + N. OLS heights are AMSL while
 * Cesium (and its world terrain) uses WGS84 ellipsoidal heights, so the map adds N to every
 * surface vertex. Served from the API to keep the 5 MB geoid grid out of the web bundle.
 */
const router = Router()

const Query = z.object({
  lat: z.coerce.number().finite().min(-90).max(90),
  lon: z.coerce.number().finite().min(-180).max(180),
})

router.get('/', (req, res) => {
  const parsed = Query.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ error: z.flattenError(parsed.error) })
    return
  }
  const { lat, lon } = parsed.data
  // The value depends only on the location: let browsers and nginx cache it.
  res.set('Cache-Control', 'public, max-age=86400')
  res.json({ undulationM: Math.round(meanSeaLevel(lat, lon) * 100) / 100 })
})

export default router
