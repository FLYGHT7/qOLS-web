import { Router } from 'express'
import { z } from 'zod'
import { calcApproach } from '../geometry/approach'
import { calcConical } from '../geometry/conical'
import { calcInnerHorizontal } from '../geometry/innerHorizontal'
import { calcOuterHorizontal } from '../geometry/outerHorizontal'
import { calcTakeOff } from '../geometry/takeOff'
import { calcTransitional } from '../geometry/transitional'
import { calcOFZ } from '../geometry/ofz'

const router = Router()

// ── Shared schemas ────────────────────────────────────────────────────────────

const PtSchema = z.object({ x: z.number().finite(), y: z.number().finite(), z: z.number().finite() })

const RunwaySchema = z.object({
  centerlineStart: PtSchema,
  centerlineEnd: PtSchema,
  threshold: PtSchema,
  runwayEndElevation: z.number().finite(),
  arpElevation: z.number().finite(),
  direction: z.union([z.literal(0), z.literal(-1)]),
})

// ── Per-surface param schemas ─────────────────────────────────────────────────

const ApproachBody = z.object({
  surface: z.literal('approach'),
  params: z.object({
    runway: RunwaySchema,
    approachWidthM: z.number().finite(),
    firstSectionLengthM: z.number().finite(),
    firstSectionSlopePct: z.number().finite(),
    secondSectionLengthM: z.number().finite(),
    secondSectionSlopePct: z.number().finite(),
    horizontalSectionLengthM: z.number().finite(),
    divergencePct: z.number().finite(),
    thresholdOffsetM: z.number().finite(),
  }),
})

const ConicalBody = z.object({
  surface: z.literal('conical'),
  params: z.object({
    runway: RunwaySchema,
    radiusM: z.number().finite(),
    heightM: z.number().finite(),
  }),
})

const InnerHorizontalBody = z.object({
  surface: z.literal('innerHorizontal'),
  params: z.object({
    runway: RunwaySchema,
    radiusM: z.number().finite(),
    heightM: z.number().finite(),
  }),
})

// Combined IH + Conical in one request
const InnerHConicalBody = z.object({
  surface: z.literal('innerHorizontalConical'),
  params: z.object({
    runway: RunwaySchema,
    ihRadiusM: z.number().finite(),
    ihHeightM: z.number().finite(),
    conicRadiusM: z.number().finite(),
    conicHeightM: z.number().finite(),
  }),
})

const OuterHorizontalBody = z.object({
  surface: z.literal('outerHorizontal'),
  params: z.object({
    arpPoint: PtSchema,
    radiusM: z.number().finite(),
    heightM: z.number().finite(),
  }),
})

const TakeOffBody = z.object({
  surface: z.literal('takeOff'),
  params: z.object({
    runway: RunwaySchema,
    initialWidthM: z.number().finite(),
    maxWidthM: z.number().finite(),
    slopePct: z.number().finite(),
    divergencePct: z.number().finite(),
    surfaceLengthM: z.number().finite(),
    startDistanceM: z.number().finite(),
    clearwayLengthM: z.number().finite(),
  }),
})

const TransitionalBody = z.object({
  surface: z.literal('transitional'),
  params: z.object({
    runway: RunwaySchema,
    approachWidthM: z.number().finite(),
    approachSlopePct: z.number().finite(),
    approachDivergencePct: z.number().finite(),
    transitionSlopePct: z.number().finite(),
  }),
})

const OFZBody = z.object({
  surface: z.literal('ofz'),
  params: z.object({
    runway: RunwaySchema,
    widthM: z.number().finite(),
    ihSlopePct: z.number().finite(),
    innerApproachWidthM: z.number().finite(),
    innerApproachDistFromThrM: z.number().finite(),
    innerApproachLengthM: z.number().finite(),
    innerApproachSlopePct: z.number().finite(),
    balkedWidthM: z.number().finite(),
    balkedDistFromThrM: z.number().finite(),
    balkedDivergencePct: z.number().finite(),
    balkedSlopePct: z.number().finite(),
  }),
})

const BodySchema = z.discriminatedUnion('surface', [
  ApproachBody,
  ConicalBody,
  InnerHorizontalBody,
  InnerHConicalBody,
  OuterHorizontalBody,
  TakeOffBody,
  TransitionalBody,
  OFZBody,
])

// ── Route ─────────────────────────────────────────────────────────────────────

router.post('/', (req, res, next) => {
  try {
    const parsed = BodySchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: z.flattenError(parsed.error) })
      return
    }

    const { surface, params } = parsed.data
    let features

    switch (surface) {
      case 'approach':
        features = calcApproach(params)
        break
      case 'conical':
        features = calcConical(params)
        break
      case 'innerHorizontal':
        features = calcInnerHorizontal(params)
        break
      case 'innerHorizontalConical':
        features = [
          ...calcInnerHorizontal({ runway: params.runway, radiusM: params.ihRadiusM, heightM: params.ihHeightM }),
          ...calcConical({ runway: params.runway, radiusM: params.conicRadiusM, heightM: params.conicHeightM }),
        ]
        break
      case 'outerHorizontal':
        features = calcOuterHorizontal(params)
        break
      case 'takeOff':
        features = calcTakeOff(params)
        break
      case 'transitional':
        features = calcTransitional(params)
        break
      case 'ofz':
        features = calcOFZ(params)
        break
    }

    res.json({ features })
  } catch (err) {
    next(err)
  }
})

export default router
