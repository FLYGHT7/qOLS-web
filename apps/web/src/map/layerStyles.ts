import type { SurfaceType } from '@/types/surfaces'

interface FillPaint {
  'fill-color': string
  'fill-opacity': number
  'fill-outline-color': string
}

export const layerStyles: Record<SurfaceType, FillPaint> = {
  outerHorizontal:        { 'fill-color': '#6366f1', 'fill-opacity': 0.25, 'fill-outline-color': '#818cf8' },
  conical:                { 'fill-color': '#f59e0b', 'fill-opacity': 0.30, 'fill-outline-color': '#fbbf24' },
  innerHorizontal:        { 'fill-color': '#10b981', 'fill-opacity': 0.30, 'fill-outline-color': '#34d399' },
  innerHorizontalConical: { 'fill-color': '#06b6d4', 'fill-opacity': 0.30, 'fill-outline-color': '#22d3ee' },
  transitional:           { 'fill-color': '#f97316', 'fill-opacity': 0.35, 'fill-outline-color': '#fb923c' },
  approach:               { 'fill-color': '#3b82f6', 'fill-opacity': 0.40, 'fill-outline-color': '#60a5fa' },
  takeOff:                { 'fill-color': '#8b5cf6', 'fill-opacity': 0.40, 'fill-outline-color': '#a78bfa' },
  ofz:                    { 'fill-color': '#ef4444', 'fill-opacity': 0.45, 'fill-outline-color': '#f87171' },
}

/** Render order: first added = bottom, last = top */
export const LAYER_ORDER: SurfaceType[] = [
  'outerHorizontal',
  'conical',
  'innerHorizontal',
  'innerHorizontalConical',
  'transitional',
  'approach',
  'takeOff',
  'ofz',
]
