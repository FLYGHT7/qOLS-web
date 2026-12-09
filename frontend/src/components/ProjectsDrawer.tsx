import { useState, useEffect } from 'react'
import { listProjects, loadProjectCalculations, deleteProject } from '@/api/projects'
import type { OlsProject, OlsCalculation } from '@/api/projects'
import { useSurfaceStore } from '@/store/surfaceStore'
import { useLayerStore } from '@/store/layerStore'
import { useProjectStore } from '@/store/projectStore'
import type { SurfaceType } from '@/types/surfaces'
import type { SurfaceFeature } from '@/geometry/types'

const VALID_SURFACE_TYPES = new Set<string>([
  'approach', 'conical', 'innerHorizontal', 'innerHorizontalConical',
  'ofz', 'outerHorizontal', 'takeOff', 'transitional',
])

function isSurfaceFeatureArray(val: unknown): val is SurfaceFeature[] {
  if (!Array.isArray(val)) return false
  return val.every(
    (f) => f !== null && typeof f === 'object' && Array.isArray((f as SurfaceFeature).geometry),
  )
}

export default function ProjectsDrawer() {
  const [open, setOpen] = useState(false)
  const [projects, setProjects] = useState<OlsProject[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingId, setLoadingId] = useState<string | null>(null)

  const setResults = useSurfaceStore((s) => s.setResults)
  const clearResults = useSurfaceStore((s) => s.clearResults)
  const setSpatialReferenceWkid = useLayerStore((s) => s.setSpatialReferenceWkid)
  const { setProjectId, setProjectName } = useProjectStore()

  async function fetchProjects() {
    setLoading(true)
    try {
      setProjects(await listProjects())
    } catch (err) {
      console.error('Failed to list projects:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (open) fetchProjects()
  }, [open])

  async function handleLoad(project: OlsProject) {
    setLoadingId(project.id)
    try {
      const calcs: OlsCalculation[] = await loadProjectCalculations(project.id)
      clearResults()
      setSpatialReferenceWkid(project.wkid)
      for (const calc of calcs) {
        if (!VALID_SURFACE_TYPES.has(calc.surface_type)) continue
        if (!isSurfaceFeatureArray(calc.features)) continue
        setResults(calc.surface_type as SurfaceType, calc.features)
      }
      setProjectId(project.id)
      setProjectName(project.name)
      setOpen(false)
    } catch (err) {
      console.error('Failed to load project:', err)
      alert(`Load failed: ${err instanceof Error ? err.message : err}`)
    } finally {
      setLoadingId(null)
    }
  }

  async function handleDelete(project: OlsProject) {
    if (!confirm(`Delete project "${project.name}"?`)) return
    try {
      await deleteProject(project.id)
      setProjects((prev) => prev.filter((p) => p.id !== project.id))
    } catch (err) {
      console.error('Delete failed:', err)
    }
  }

  return (
    <>
      <div className="px-3 py-2 border-b border-neutral-700 shrink-0">
        <button
          onClick={() => setOpen((v) => !v)}
          className="w-full text-left text-[10px] text-neutral-500 uppercase tracking-wider
                     hover:text-neutral-300 transition-colors flex items-center justify-between"
        >
          <span>Saved Projects</span>
          <span>{open ? '▲' : '▼'}</span>
        </button>
      </div>

      {open && (
        <div className="border-b border-neutral-700 shrink-0 max-h-48 overflow-y-auto">
          {loading && (
            <p className="text-xs text-neutral-500 text-center py-3">Loading…</p>
          )}
          {!loading && projects.length === 0 && (
            <p className="text-xs text-neutral-600 text-center py-3">No saved projects</p>
          )}
          {!loading && projects.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between px-3 py-2 border-b border-neutral-800 last:border-0"
            >
              <div className="min-w-0">
                <p className="text-xs text-neutral-200 truncate">{p.name}</p>
                <p className="text-[10px] text-neutral-600">
                  {p.classification} · Code {p.code} · EPSG:{p.wkid}
                </p>
              </div>
              <div className="flex gap-1 shrink-0 ml-2">
                <button
                  onClick={() => handleLoad(p)}
                  disabled={loadingId === p.id}
                  className="text-[10px] px-2 py-0.5 bg-blue-700 hover:bg-blue-600 disabled:bg-neutral-700
                             text-white rounded-sm transition-colors"
                >
                  {loadingId === p.id ? '…' : 'Load'}
                </button>
                <button
                  onClick={() => handleDelete(p)}
                  className="text-[10px] px-2 py-0.5 bg-neutral-700 hover:bg-red-800
                             text-neutral-300 rounded-sm transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
