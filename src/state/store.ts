import { create } from 'zustand';
import type { ChronoMapProject, Era, Landmark, Polity, ProjectMeta, ReferenceImage, Territory } from './schema';
import { createEmptyProject, generateId } from './schema';
import type { GCPPair } from '../map/gcp';
import { deleteImage } from '../utils/imageStore';
import {
  initWorkspace, saveProject as saveProjectToIDB, loadProject as loadProjectFromIDB,
  deleteProject as deleteProjectFromIDB,
  saveWorkspaceIndex, buildIndexEntry, updateIndex, removeFromIndex,
  type WorkspaceIndex,
} from '../utils/workspace';
import { clearFileHandle } from '../utils/io';

export type AppMode = 'view' | 'edit';
export type SidebarTab = 'polities' | 'eras' | 'territories' | 'landmarks' | 'images' | null;

interface StoreState {
  loading: boolean;
  project: ChronoMapProject;
  activeProjectId: string | null;
  workspaceIndex: WorkspaceIndex;
  showProjectManager: boolean;
  currentYear: number;
  mode: AppMode;
  sidebarTab: SidebarTab;
  projectLoadCount: number;

  activeEditEra: Era | null;
  activeBrushPolityId: string | null;
  selectedTerritoryId: string | null;
  isEditingTerritory: boolean;
  isDrawingTerritory: boolean;
  hiddenPolityIds: string[];
  selectedImageId: string | null;

  showProjectSettings: boolean;
  importSource: ChronoMapProject | null;

  alignMode: 'idle' | 'gcp';
  alignImageId: string | null;
  gcpPairs: GCPPair[];
  gcpPendingImagePoint: [number, number] | null;

  init: () => Promise<void>;
  setShowProjectManager: (show: boolean) => void;
  openProject: (projectId: string) => Promise<void>;
  createAndOpenProject: (project: ChronoMapProject) => Promise<string>;
  deleteProjectFromWorkspace: (projectId: string) => Promise<void>;
  duplicateProject: (projectId: string) => Promise<string>;
  markExported: (projectId: string) => void;

  loadProject: (project: ChronoMapProject) => void;
  setShowProjectSettings: (show: boolean) => void;
  setImportSource: (project: ChronoMapProject | null) => void;
  mergeImport: (data: { polities: Polity[]; eras: Era[]; territories: Territory[]; images: ReferenceImage[] }) => void;
  updateMeta: (patch: Partial<ProjectMeta>) => void;
  setYear: (year: number) => void;
  setMode: (mode: AppMode) => void;
  setSidebarTab: (tab: SidebarTab) => void;

  setActiveEditEra: (era: Era | null) => void;
  setActiveBrush: (polityId: string | null) => void;
  setSelectedTerritory: (id: string | null) => void;
  setIsEditingTerritory: (editing: boolean) => void;
  setIsDrawingTerritory: (drawing: boolean) => void;
  togglePolityVisibility: (polityId: string) => void;
  setSelectedImage: (id: string | null) => void;

  startGCPAlign: (imageId: string) => void;
  cancelGCPAlign: () => void;
  applyGCPAlign: () => void;
  addGCPImagePoint: (point: [number, number]) => void;
  addGCPMapPoint: (point: [number, number]) => void;
  removeGCPPair: (id: string) => void;
  undoGCPPair: () => void;
  clearGCPPairs: () => void;

  addPolity: (data: Omit<Polity, 'id'>) => Polity;
  updatePolity: (id: string, patch: Partial<Omit<Polity, 'id'>>) => void;
  deletePolity: (id: string) => void;

  addEra: (data: Omit<Era, 'id'>) => Era;
  updateEra: (id: string, patch: Partial<Omit<Era, 'id'>>) => void;
  deleteEra: (id: string) => void;

  addTerritory: (data: Omit<Territory, 'id'>) => Territory;
  updateTerritory: (id: string, patch: Partial<Omit<Territory, 'id'>>) => void;
  deleteTerritory: (id: string) => void;
  duplicateTerritoriesForEra: (sourceEra: Era, targetYearStart: number, targetYearEnd: number) => void;

  addLandmark: (data: Omit<Landmark, 'id'>) => Landmark;
  updateLandmark: (id: string, patch: Partial<Omit<Landmark, 'id'>>) => void;
  deleteLandmark: (id: string) => void;

  addReferenceImage: (data: Omit<ReferenceImage, 'id'>) => ReferenceImage;
  updateReferenceImage: (id: string, patch: Partial<Omit<ReferenceImage, 'id'>>) => void;
  deleteReferenceImage: (id: string) => void;
}

const emptyIndex: WorkspaceIndex = { version: 1, activeProjectId: null, projects: [] };

let _set: ((s: Partial<StoreState>) => void) | null = null;

function persist(get: () => StoreState): void {
  const { activeProjectId, project, workspaceIndex } = get();
  if (!activeProjectId) return;

  const existing = workspaceIndex.projects.find(p => p.id === activeProjectId);
  const entry = buildIndexEntry(activeProjectId, project, existing ?? undefined);
  const newIndex = updateIndex(workspaceIndex, entry);
  newIndex.activeProjectId = activeProjectId;
  saveWorkspaceIndex(newIndex);
  _set?.({ workspaceIndex: newIndex });

  saveProjectToIDB(activeProjectId, project).catch(() => {});
}

function resetEditState() {
  return {
    activeEditEra: null,
    activeBrushPolityId: null,
    selectedTerritoryId: null,
    selectedImageId: null,
    hiddenPolityIds: [] as string[],
    isDrawingTerritory: false,
    isEditingTerritory: false,
    alignMode: 'idle' as const,
    alignImageId: null,
    gcpPairs: [] as GCPPair[],
    gcpPendingImagePoint: null,
  };
}

export const useStore = create<StoreState>((set, get) => {
_set = set;
return ({
  loading: true,
  project: createEmptyProject(),
  activeProjectId: null,
  workspaceIndex: emptyIndex,
  showProjectManager: false,
  currentYear: 1000,
  mode: 'view',
  sidebarTab: null,
  projectLoadCount: 0,

  activeEditEra: null,
  activeBrushPolityId: null,
  selectedTerritoryId: null,
  isEditingTerritory: false,
  isDrawingTerritory: false,
  hiddenPolityIds: [],
  selectedImageId: null,

  showProjectSettings: false,
  importSource: null,

  alignMode: 'idle',
  alignImageId: null,
  gcpPairs: [],
  gcpPendingImagePoint: null,

  init: async () => {
    const { index, activeProject } = await initWorkspace();
    if (activeProject) {
      set(s => ({
        loading: false,
        workspaceIndex: index,
        activeProjectId: activeProject.id,
        project: activeProject.project,
        currentYear: activeProject.project.meta.defaultYear,
        showProjectManager: false,
        projectLoadCount: s.projectLoadCount + 1,
      }));
    } else {
      set({
        loading: false,
        workspaceIndex: index,
        showProjectManager: true,
      });
    }
  },

  setShowProjectManager: (show) => {
    if (show && get().activeProjectId) {
      persist(get);
    }
    set({ showProjectManager: show });
  },

  openProject: async (projectId) => {
    const current = get().activeProjectId;
    if (current) persist(get);

    const project = await loadProjectFromIDB(projectId);
    if (!project) return;

    clearFileHandle();
    const idx = get().workspaceIndex;
    const newIndex = { ...idx, activeProjectId: projectId };
    saveWorkspaceIndex(newIndex);

    set(s => ({
      project,
      activeProjectId: projectId,
      workspaceIndex: newIndex,
      currentYear: project.meta.defaultYear,
      showProjectManager: false,
      projectLoadCount: s.projectLoadCount + 1,
      ...resetEditState(),
    }));
  },

  createAndOpenProject: async (project) => {
    const current = get().activeProjectId;
    if (current) persist(get);

    const projectId = generateId();
    await saveProjectToIDB(projectId, project);

    const entry = buildIndexEntry(projectId, project);
    let idx = get().workspaceIndex;
    idx = updateIndex(idx, entry);
    idx.activeProjectId = projectId;
    saveWorkspaceIndex(idx);

    clearFileHandle();
    set(s => ({
      project,
      activeProjectId: projectId,
      workspaceIndex: idx,
      currentYear: project.meta.defaultYear,
      showProjectManager: false,
      projectLoadCount: s.projectLoadCount + 1,
      ...resetEditState(),
    }));

    return projectId;
  },

  deleteProjectFromWorkspace: async (projectId) => {
    await deleteProjectFromIDB(projectId);
    let idx = get().workspaceIndex;
    idx = removeFromIndex(idx, projectId);
    saveWorkspaceIndex(idx);

    if (get().activeProjectId === projectId) {
      clearFileHandle();
      set(s => ({
        workspaceIndex: idx,
        activeProjectId: null,
        project: createEmptyProject(),
        showProjectManager: true,
        projectLoadCount: s.projectLoadCount + 1,
        ...resetEditState(),
      }));
    } else {
      set({ workspaceIndex: idx });
    }
  },

  duplicateProject: async (projectId) => {
    const project = await loadProjectFromIDB(projectId);
    if (!project) return '';

    const newId = generateId();
    const copy = {
      ...project,
      meta: { ...project.meta, name: `${project.meta.name} (Copy)` },
    };
    await saveProjectToIDB(newId, copy);

    const entry = buildIndexEntry(newId, copy);
    let idx = get().workspaceIndex;
    idx = updateIndex(idx, entry);
    saveWorkspaceIndex(idx);
    set({ workspaceIndex: idx });

    return newId;
  },

  markExported: (projectId) => {
    let idx = get().workspaceIndex;
    const entry = idx.projects.find(p => p.id === projectId);
    if (!entry) return;
    const updated = { ...entry, lastExportedAt: new Date().toISOString() };
    idx = updateIndex(idx, updated);
    saveWorkspaceIndex(idx);
    set({ workspaceIndex: idx });
  },

  loadProject: (project) => {
    set(s => ({
      project,
      currentYear: project.meta.defaultYear,
      projectLoadCount: s.projectLoadCount + 1,
      ...resetEditState(),
    }));
    persist(get);
  },

  setYear: (year) => set({ currentYear: year }),
  setShowProjectSettings: (show) => set({ showProjectSettings: show }),
  setImportSource: (project) => set({ importSource: project }),
  mergeImport: (data) => {
    const current = get().project;
    set({
      project: {
        ...current,
        polities: [...current.polities, ...data.polities],
        eras: [...current.eras, ...data.eras],
        territories: [...current.territories, ...data.territories],
        referenceImages: [...current.referenceImages, ...data.images],
      },
      importSource: null,
    });
    persist(get);
  },
  updateMeta: (patch) => {
    set(s => ({ project: { ...s.project, meta: { ...s.project.meta, ...patch } } }));
    persist(get);
  },

  setMode: (mode) => {
    if (get().mode === mode) return;
    set({ mode, sidebarTab: mode === 'edit' ? 'polities' : null });
  },

  setSidebarTab: (tab) => set({ sidebarTab: tab }),

  setActiveEditEra: (era) => set({ activeEditEra: era, selectedTerritoryId: null, isEditingTerritory: false }),
  setActiveBrush: (polityId) => set({ activeBrushPolityId: polityId }),
  setSelectedTerritory: (id) => set({ selectedTerritoryId: id, isEditingTerritory: false }),
  setIsEditingTerritory: (editing) => set({ isEditingTerritory: editing }),
  setIsDrawingTerritory: (drawing) => set({ isDrawingTerritory: drawing }),
  togglePolityVisibility: (polityId) => set(s => ({
    hiddenPolityIds: s.hiddenPolityIds.includes(polityId)
      ? s.hiddenPolityIds.filter(id => id !== polityId)
      : [...s.hiddenPolityIds, polityId],
  })),
  setSelectedImage: (id) => set({ selectedImageId: id }),

  startGCPAlign: (imageId) => {
    const img = get().project.referenceImages.find(r => r.id === imageId);
    const existingPairs: GCPPair[] = (img?.gcps ?? []).map(g => ({
      id: generateId(),
      imagePoint: g.imagePoint,
      mapPoint: g.mapPoint,
    }));
    set({
      alignMode: 'gcp',
      alignImageId: imageId,
      gcpPairs: existingPairs,
      gcpPendingImagePoint: null,
    });
  },
  cancelGCPAlign: () => set({
    alignMode: 'idle',
    alignImageId: null,
    gcpPairs: [],
    gcpPendingImagePoint: null,
  }),
  applyGCPAlign: () => {
    const { alignImageId, gcpPairs } = get();
    if (!alignImageId || gcpPairs.length < 3) return;
    const gcps = gcpPairs.map(p => ({ imagePoint: p.imagePoint, mapPoint: p.mapPoint }));
    set(s => ({
      project: {
        ...s.project,
        referenceImages: s.project.referenceImages.map(r =>
          r.id === alignImageId ? { ...r, gcps } : r
        ),
      },
      alignMode: 'idle' as const,
      alignImageId: null,
      gcpPairs: [],
      gcpPendingImagePoint: null,
    }));
    persist(get);
  },
  addGCPImagePoint: (point) => set({ gcpPendingImagePoint: point }),
  addGCPMapPoint: (point) => {
    const pending = get().gcpPendingImagePoint;
    if (!pending) return;
    const pair: GCPPair = { id: generateId(), imagePoint: pending, mapPoint: point };
    set(s => ({
      gcpPairs: [...s.gcpPairs, pair],
      gcpPendingImagePoint: null,
    }));
  },
  removeGCPPair: (id) => set(s => ({
    gcpPairs: s.gcpPairs.filter(p => p.id !== id),
  })),
  undoGCPPair: () => set(s => {
    if (s.gcpPendingImagePoint) return { gcpPendingImagePoint: null };
    if (s.gcpPairs.length === 0) return {};
    return { gcpPairs: s.gcpPairs.slice(0, -1) };
  }),
  clearGCPPairs: () => set({ gcpPairs: [], gcpPendingImagePoint: null }),

  addPolity: (data) => {
    const polity: Polity = { id: generateId(), ...data };
    set(s => ({ project: { ...s.project, polities: [...s.project.polities, polity] } }));
    persist(get);
    return polity;
  },

  updatePolity: (id, patch) => {
    set(s => ({
      project: { ...s.project, polities: s.project.polities.map(p => p.id === id ? { ...p, ...patch } : p) },
    }));
    persist(get);
  },

  deletePolity: (id) => {
    set(s => ({
      project: {
        ...s.project,
        polities: s.project.polities.filter(p => p.id !== id),
        territories: s.project.territories.filter(t => t.polityId !== id),
        landmarks: s.project.landmarks.map(l => l.polityId === id ? { ...l, polityId: null } : l),
      },
    }));
    persist(get);
  },

  addEra: (data) => {
    const era: Era = { id: generateId(), ...data };
    set(s => ({ project: { ...s.project, eras: [...s.project.eras, era] } }));
    persist(get);
    return era;
  },

  updateEra: (id, patch) => {
    set(s => ({
      project: { ...s.project, eras: s.project.eras.map(e => e.id === id ? { ...e, ...patch } : e) },
    }));
    persist(get);
  },

  deleteEra: (id) => {
    set(s => ({
      project: { ...s.project, eras: s.project.eras.filter(e => e.id !== id) },
    }));
    persist(get);
  },

  addTerritory: (data) => {
    const territory: Territory = { id: generateId(), ...data };
    set(s => ({ project: { ...s.project, territories: [...s.project.territories, territory] } }));
    persist(get);
    return territory;
  },

  updateTerritory: (id, patch) => {
    set(s => ({
      project: { ...s.project, territories: s.project.territories.map(t => t.id === id ? { ...t, ...patch } : t) },
    }));
    persist(get);
  },

  deleteTerritory: (id) => {
    set(s => ({
      project: { ...s.project, territories: s.project.territories.filter(t => t.id !== id) },
      selectedTerritoryId: s.selectedTerritoryId === id ? null : s.selectedTerritoryId,
    }));
    persist(get);
  },

  duplicateTerritoriesForEra: (sourceEra, targetYearStart, targetYearEnd) => {
    const sourceTerritories = get().project.territories.filter(t =>
      t.yearStart <= sourceEra.yearEnd && t.yearEnd >= sourceEra.yearStart,
    );
    const newTerritories = sourceTerritories.map(t => ({
      id: generateId(),
      polityId: t.polityId,
      yearStart: targetYearStart,
      yearEnd: targetYearEnd,
      geometry: JSON.parse(JSON.stringify(t.geometry)) as typeof t.geometry,
      notes: t.notes,
    }));
    set(s => ({
      project: { ...s.project, territories: [...s.project.territories, ...newTerritories] },
    }));
    persist(get);
  },

  addLandmark: (data) => {
    const landmark: Landmark = { id: generateId(), ...data };
    set(s => ({ project: { ...s.project, landmarks: [...s.project.landmarks, landmark] } }));
    persist(get);
    return landmark;
  },

  updateLandmark: (id, patch) => {
    set(s => ({
      project: { ...s.project, landmarks: s.project.landmarks.map(l => l.id === id ? { ...l, ...patch } : l) },
    }));
    persist(get);
  },

  deleteLandmark: (id) => {
    set(s => ({
      project: { ...s.project, landmarks: s.project.landmarks.filter(l => l.id !== id) },
    }));
    persist(get);
  },

  addReferenceImage: (data) => {
    const img: ReferenceImage = { id: generateId(), ...data };
    set(s => ({ project: { ...s.project, referenceImages: [...s.project.referenceImages, img] } }));
    persist(get);
    return img;
  },

  updateReferenceImage: (id, patch) => {
    set(s => ({
      project: { ...s.project, referenceImages: s.project.referenceImages.map(r => r.id === id ? { ...r, ...patch } : r) },
    }));
    persist(get);
  },

  deleteReferenceImage: (id) => {
    const projectId = get().activeProjectId;
    set(s => ({
      project: { ...s.project, referenceImages: s.project.referenceImages.filter(r => r.id !== id) },
      selectedImageId: s.selectedImageId === id ? null : s.selectedImageId,
    }));
    if (projectId) deleteImage(projectId, id).catch(() => {});
    persist(get);
  },
})});

