export const SURFACE_TYPES = [
  'approach',
  'conical',
  'innerHorizontal',
  'innerHorizontalConical',
  'ofz',
  'outerHorizontal',
  'takeOff',
  'transitional',
] as const

export type SurfaceType = (typeof SURFACE_TYPES)[number]

export const SURFACE_LABELS: Record<SurfaceType, string> = {
  approach: 'Approach',
  conical: 'Conical',
  innerHorizontal: 'Inner Horizontal',
  innerHorizontalConical: 'Inner H + Conical',
  ofz: 'OFZ',
  outerHorizontal: 'Outer Horizontal',
  takeOff: 'Take-Off Climb',
  transitional: 'Transitional',
}
