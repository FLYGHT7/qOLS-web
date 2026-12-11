import { useRef, useState } from 'react'
import { FolderOpen, Trash2 } from 'lucide-react'
import { listProjects, loadProjectCalculations, deleteProject } from '@/api/projects'
import type { OlsProject, OlsCalculation } from '@/api/projects'
import { useSurfaceStore } from '@/store/surfaceStore'
import { useLayerStore } from '@/store/layerStore'
import { useProjectStore } from '@/store/projectStore'
import type { SurfaceType } from '@/types/surfaces'
import type { SurfaceFeature } from '@ols/geometry'
import { restoreLayers } from '@/lib/layers'
import { restoreRunway } from '@/lib/restoreRunway'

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
  const menuRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [projects, setProjects] = useState<OlsProject[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingId, setLoadingId] = useState<string | null>(null)

  const setResults = useSurfaceStore((s) => s.setResults)
  const clearResults = useSurfaceStore((s) => s.clearResults)
  const setSpatialReferenceWkid = useLayerStore((s) => s.setSpatialReferenceWkid)
  const { setProjectId, setProjectName } = useProjectStore()

  async function fetchProjects() {
    setLoading(true)
    setError(null)
    setConfirmId(null)
    try {
      setProjects(await listProjects())
    } catch (err) {
      console.error('Failed to list projects:', err)
      setError('Could not reach the projects service. Try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleLoad(project: OlsProject) {
    setLoadingId(project.id)
    try {
      const calcs: OlsCalculation[] = await loadProjectCalculations(project.id)
      clearResults()
      setSpatialReferenceWkid(project.wkid)
      const runway = restoreRunway(project.runway_geojson)
      if (runway) useLayerStore.getState().setRunwayInput(runway)
      for (const calc of calcs) {
        if (!VALID_SURFACE_TYPES.has(calc.surface_type)) continue
        if (!isSurfaceFeatureArray(calc.features)) continue
        for (const l of restoreLayers(calc.surface_type as SurfaceType, calc.params, calc.features)) {
          setResults(l.id, l.features, l.note, l.params)
        }
      }
      setProjectId(project.id)
      setProjectName(project.name)
      menuRef.current?.hidePopover()
    } catch (err) {
      console.error('Failed to load project:', err)
      setError(`Load failed: ${err instanceof Error ? err.message : err}`)
    } finally {
      setLoadingId(null)
    }
  }

  async function handleDelete(project: OlsProject) {
    if (confirmId !== project.id) {
      setConfirmId(project.id)
      return
    }
    try {
      await deleteProject(project.id)
      setProjects((prev) => prev.filter((p) => p.id !== project.id))
    } catch (err) {
      console.error('Delete failed:', err)
      setError(`Delete failed: ${err instanceof Error ? err.message : err}`)
    }
  }

  return (
    <>
      <button type="button" popoverTarget="projects-menu" className="btn" aria-label="Saved projects" title="Saved projects">
        <FolderOpen aria-hidden className="size-4" />
        <span className="hidden md:inline">Projects</span>
      </button>

      <div
        id="projects-menu"
        ref={menuRef}
        popover="auto"
        onToggle={(e) => { if (e.newState === 'open') fetchProjects() }}
        className="fixed inset-auto top-12 right-2 m-0 max-h-[60vh] w-80 max-w-[calc(100vw-1rem)] overflow-y-auto
                   rounded-lg border border-neutral-700 bg-neutral-900 text-neutral-100 shadow-xl"
      >
        {error && <p role="alert" className="px-3 py-2 text-xs text-red-300">{error}</p>}
        {loading && <p className="hint px-3 py-3">Loading…</p>}
        {!loading && !error && projects.length === 0 && (
          <p className="hint px-3 py-3">No saved projects yet. Calculate a surface, name the project and save it.</p>
        )}
        {!loading && projects.map((p) => (
          <div key={p.id} className="flex items-center gap-2 border-b border-neutral-800 px-3 py-2 last:border-0">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{p.name}</p>
              <p className="hint">{p.classification} · Code {p.code} · EPSG:{p.wkid}</p>
            </div>
            <button type="button" onClick={() => handleLoad(p)} disabled={loadingId === p.id} className="btn">
              {loadingId === p.id ? 'Loading…' : 'Load'}
            </button>
            <button
              type="button"
              onClick={() => handleDelete(p)}
              className={`btn ${confirmId === p.id ? 'border-red-600 text-red-300' : 'btn-icon'}`}
              aria-label={`Delete ${p.name}`}
              title="Delete"
            >
              {confirmId === p.id ? 'Delete?' : <Trash2 aria-hidden className="size-4" />}
            </button>
          </div>
        ))}
      </div>
    </>
  )
}
