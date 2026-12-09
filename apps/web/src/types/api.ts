// ── Generic API envelope ────────────────────────────────────────────────────
export type ApiResponse<T> =
  | { data: T; error?: never }
  | { data?: never; error: string }

// ── Rule set API ─────────────────────────────────────────────────────────────
export type RuleSetName = string

export interface RuleSetListResponse {
  names: RuleSetName[]
}

// ── ICAO Annex 14 rule-set shape (mirrors backend/src/rules/icao_annex14.json) ──
export type AerodromeCode = '1' | '2' | '3' | '4'
export type RunwayClassification =
  | 'Non-instrument'
  | 'Non-precision approach'
  | 'Precision Approach CAT I'
  | 'Precision Approach CAT II or III'

type ByClassAndCode = Record<RunwayClassification, Record<AerodromeCode, number>>

export interface IcaoRuleSet {
  name: string
  description: string
  inner_horizontal: {
    height_m: number
    radius_m: ByClassAndCode
  }
  conical: {
    slope_pct: number
    height_m: ByClassAndCode
    default_radius_m: number
  }
  approach: {
    width_m: ByClassAndCode
    threshold_offset_m: ByClassAndCode
    divergence_pct: ByClassAndCode
    L1_m: ByClassAndCode
    slope1_pct: ByClassAndCode
    L2_m: ByClassAndCode
    slope2_pct: ByClassAndCode
    LH_m: ByClassAndCode
  }
  transitional: {
    slope_pct: ByClassAndCode
  }
  ofz: {
    width_m: Partial<ByClassAndCode>
    ih_slope_pct: Partial<ByClassAndCode>
  }
  inner_approach: {
    width_m: Partial<ByClassAndCode>
    distance_from_threshold_m: Partial<ByClassAndCode>
    length_m: Partial<ByClassAndCode>
    slope_pct: Partial<ByClassAndCode>
  }
  balked_landing: {
    width_m: Partial<ByClassAndCode>
    distance_from_threshold_m: Partial<ByClassAndCode>
    divergence_pct: Partial<ByClassAndCode>
    slope_pct: Partial<ByClassAndCode>
  }
}
