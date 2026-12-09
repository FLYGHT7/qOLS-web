import { calcApproach, type ApproachParams } from './approach.ts'
import { calcConical, type ConicalParams } from './conical.ts'
import { calcInnerHorizontal, type InnerHorizontalParams } from './innerHorizontal.ts'
import { calcOuterHorizontal, type OuterHorizontalParams } from './outerHorizontal.ts'
import { calcTakeOff, type TakeOffParams } from './takeOff.ts'
import { calcTransitional, type TransitionalParams } from './transitional.ts'
import { calcOFZ, type OFZParams } from './ofz.ts'
import type { RunwayInput, SurfaceFeature } from './types.ts'

/** Inner Horizontal + Conical computed together, sharing the runway. */
export interface InnerHorizontalConicalParams {
  runway: RunwayInput
  ihRadiusM: number
  ihHeightM: number
  conicRadiusM: number
  conicHeightM: number
}

/** One calculation request: the surface kind plus its parameters (discriminated by `surface`). */
export type SurfaceRequest =
  | { surface: 'approach'; params: ApproachParams }
  | { surface: 'conical'; params: ConicalParams }
  | { surface: 'innerHorizontal'; params: InnerHorizontalParams }
  | { surface: 'innerHorizontalConical'; params: InnerHorizontalConicalParams }
  | { surface: 'outerHorizontal'; params: OuterHorizontalParams }
  | { surface: 'takeOff'; params: TakeOffParams }
  | { surface: 'transitional'; params: TransitionalParams }
  | { surface: 'ofz'; params: OFZParams }

export type SurfaceKind = SurfaceRequest['surface']

/**
 * Single dispatcher used by both the API (`POST /api/calculate`) and the web Web Worker,
 * so both compute surfaces through exactly the same code path.
 */
export function calculateSurface(req: SurfaceRequest): SurfaceFeature[] {
  switch (req.surface) {
    case 'approach':
      return calcApproach(req.params)
    case 'conical':
      return calcConical(req.params)
    case 'innerHorizontal':
      return calcInnerHorizontal(req.params)
    case 'innerHorizontalConical': {
      const p = req.params
      return [
        ...calcInnerHorizontal({ runway: p.runway, radiusM: p.ihRadiusM, heightM: p.ihHeightM }),
        ...calcConical({ runway: p.runway, radiusM: p.conicRadiusM, heightM: p.conicHeightM }),
      ]
    }
    case 'outerHorizontal':
      return calcOuterHorizontal(req.params)
    case 'takeOff':
      return calcTakeOff(req.params)
    case 'transitional':
      return calcTransitional(req.params)
    case 'ofz':
      return calcOFZ(req.params)
  }
}
