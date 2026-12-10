import { useState } from 'react'
import { Save } from 'lucide-react'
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
  const [error, setError] = useState<string | null>(null)

  async function handleSave() {
    setError(null)
    if (!projectName.trim()) {
      setError('Enter a project name before saving.')
      return
    }
    if (!runwayInput) {
      setError('Add a runway before saving.')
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
            ? saveCalculation(pid!, surfaceType, {}, features)
            : Promise.resolve(),
        ),
      )
    } catch (err) {
      console.error('Save failed:', err)
      setError(`Save failed: ${err instanceof Error ? err.message : err}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1 sm:max-w-sm">
      <input
        type="text"
        value={projectName}
        onChange={(e) => { setProjectName(e.target.value); setError(null) }}
        placeholder="Project name…"
        aria-label="Project name"
        className="field w-full"
      />
      <button
        type="button"
        onClick={handleSave}
        disabled={saving || !hasResults}
        title={hasResults ? 'Save project' : 'Calculate at least one surface first'}
        aria-label="Save project"
        className="btn"
      >
        <Save aria-hidden className="size-4" />
        <span className="hidden md:inline">{saving ? 'Saving…' : 'Save'}</span>
      </button>
      {error && (
        <p
          role="alert"
          className="fixed top-14 left-1/2 z-50 w-max max-w-[90vw] -translate-x-1/2 rounded-lg border border-red-700
                     bg-neutral-900 px-3 py-2 text-xs text-red-300 shadow-lg"
        >
          {error}
        </p>
      )}
    </div>
  )
}
