import { FilePlus2 } from 'lucide-react'
import { useState } from 'react'
import { useDrawStore } from '@/store/drawStore'
import { useGeometryLayerStore } from '@/store/geometryLayerStore'
import { useLayerStore } from '@/store/layerStore'
import { useProjectStore } from '@/store/projectStore'
import { useSurfaceStore } from '@/store/surfaceStore'

/** Starts over: runway, drawings, surfaces and project name. Asks with a second click. */
export default function NewProjectButton({ onReset }: { onReset: () => void }) {
  const [confirming, setConfirming] = useState(false)

  function handleClick() {
    if (!confirming) {
      setConfirming(true)
      return
    }
    setConfirming(false)
    useDrawStore.setState({ mode: 'none', pendingStart: null })
    useGeometryLayerStore.getState().reset()
    useLayerStore.getState().clearRunway()
    useSurfaceStore.getState().clearResults()
    useProjectStore.setState({ projectId: null, projectName: '' })
    onReset()
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      onBlur={() => setConfirming(false)}
      className={`btn ${confirming ? 'border-red-600 text-red-300' : ''}`}
      aria-label={confirming ? 'Confirm: discard and start a new project' : 'New project'}
      title="Clear runway and surfaces"
    >
      <FilePlus2 aria-hidden className="size-4" />
      <span className={confirming ? '' : 'hidden md:inline'}>{confirming ? 'Discard?' : 'New'}</span>
    </button>
  )
}
