import { useState, useEffect } from 'react'
import type { IcaoRuleSet, RunwayClassification, AerodromeCode } from '@/types/api'
import { API_BASE } from '@/lib/apiBase'

interface UseIcaoRulesResult {
  rules: IcaoRuleSet | null
  loading: boolean
  get: (table: ByClassAndCodeTable, cls: RunwayClassification, code: AerodromeCode) => number
}

type ByClassAndCodeTable = Record<string, Record<string, number>>

export function useIcaoRules(): UseIcaoRulesResult {
  const [rules, setRules] = useState<IcaoRuleSet | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`${API_BASE}/api/rules/icao_annex14`)
      .then((r) => r.json())
      .then((d) => { setRules(d.data ?? d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  function get(
    table: ByClassAndCodeTable,
    cls: RunwayClassification,
    code: AerodromeCode,
  ): number {
    return table?.[cls]?.[code] ?? 0
  }

  return { rules, loading, get }
}
