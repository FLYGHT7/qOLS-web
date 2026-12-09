import { useProjectStore } from '@/store/projectStore'
import { useSurfaceStore } from '@/store/surfaceStore'
import { useLayerStore } from '@/store/layerStore'
import { createProject, saveCalculation } from '@/api/projects'
import type { SurfaceType } from '@/types/surfaces'
import type { RunwayClassification, AerodromeCode } from '@/types/api'

interface Props {
  classification: RunwayClassification
  code: AerodromeCode
  arpElevation: number
}

export default function SaveProjectBar({ classification, code, arpElevation }: Props) {
  const { projectId, projectName, saving, setProjectId, setProjectName, setSaving } = useProjectStore()
  const results = useSurfaceStore((s) => s.results)
  const wkid = useLayerStore((s) => s.spatialReferenceWkid)
  const runwayInput = useLayerStore((s) => s.runwayInput)

  const hasResults = Object.keys(results).length > 0

  async function handleSave() {
    if (!projectName.trim()) {
      alert('Enter a project name before saving.')
      return
    }
    if (!runwayInput) {
      alert('Load a runway file before saving.')
      return
    }
    setSaving(true)
    try {
      // Create project on first save, reuse ID on subsequent saves
      let pid = projectId
      if (!pid) {
        const project = await createProject({
          name: projectName.trim(),
          wkid,
          classification,
          code,
          arpElevation,
          runwayGeojson: runwayInput,
        })
        pid = project.id
        setProjectId(pid)
      }

      // Save each calculated surface
      const saves = Object.entries(results) as [SurfaceType, typeof results[SurfaceType]][]
      await Promise.all(
        saves.map(([surfaceType, features]) =>
          features && features.length > 0
            ? saveCalculation(pid!, surfaceType, {}, features, wkid)
            : Promise.resolve(),
        ),
      )
    } catch (err) {
      console.error('Save failed:', err)
      alert(`Save failed: ${err instanceof Error ? err.message : err}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="px-3 py-2 border-b border-neutral-700 flex gap-2 items-center shrink-0">
      <input
        type="text"
        value={projectName}
        onChange={(e) => setProjectName(e.target.value)}
        placeholder="Project name…"
        className="flex-1 min-w-0 bg-neutral-800 border border-neutral-600 rounded-sm px-2 py-1
                   text-xs text-neutral-200 placeholder-neutral-600
                   focus:outline-hidden focus:border-blue-500"
      />
      <button
        onClick={handleSave}
        disabled={saving || !hasResults}
        className="shrink-0 bg-emerald-700 hover:bg-emerald-600 disabled:bg-neutral-700
                   disabled:text-neutral-500 text-white text-xs font-medium px-3 py-1 rounded-sm
                   transition-colors"
      >
        {saving ? 'Saving…' : 'Save'}
      </button>
    </div>
  )
}
