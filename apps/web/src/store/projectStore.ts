import { create } from 'zustand'

interface ProjectState {
  projectId: string | null
  projectName: string
  saving: boolean
  setProjectId: (id: string | null) => void
  setProjectName: (name: string) => void
  setSaving: (v: boolean) => void
}

export const useProjectStore = create<ProjectState>()((set) => ({
  projectId: null,
  projectName: '',
  saving: false,
  setProjectId: (id) => set({ projectId: id }),
  setProjectName: (name) => set({ projectName: name }),
  setSaving: (v) => set({ saving: v }),
}))
