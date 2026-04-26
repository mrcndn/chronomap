import type { ChronoMapProject } from '../state/schema';
import {
  saveProjectData, loadProjectData, deleteProjectData, loadAllProjectIds,
  saveImage, loadProjectImages, deleteProjectImages,
  loadAllLegacyImages, deleteLegacyImage,
} from './imageStore';

const WORKSPACE_KEY = 'chronomap_workspace';
const LEGACY_AUTOSAVE_KEY = 'chronomap_autosave';
const LEGACY_TS_KEY = 'chronomap_autosave_ts';

export interface ProjectIndexEntry {
  id: string;
  name: string;
  createdAt: string;
  lastSavedAt: string;
  lastExportedAt: string | null;
  dataSize: number;
  imageCount: number;
  yearRange: [number, number];
  polityCount: number;
  territoryCount: number;
}

export interface WorkspaceIndex {
  version: 1;
  activeProjectId: string | null;
  projects: ProjectIndexEntry[];
}

// --- Index CRUD (localStorage, synchronous) ---

export function loadWorkspaceIndex(): WorkspaceIndex | null {
  const raw = localStorage.getItem(WORKSPACE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as WorkspaceIndex;
  } catch {
    return null;
  }
}

export function saveWorkspaceIndex(index: WorkspaceIndex): void {
  try {
    localStorage.setItem(WORKSPACE_KEY, JSON.stringify(index));
  } catch { /* quota — unlikely for small index */ }
}

function createEmptyIndex(): WorkspaceIndex {
  return { version: 1, activeProjectId: null, projects: [] };
}

export function buildIndexEntry(id: string, project: ChronoMapProject, existing?: Partial<ProjectIndexEntry>): ProjectIndexEntry {
  const json = JSON.stringify(project);
  return {
    id,
    name: project.meta.name,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
    lastSavedAt: new Date().toISOString(),
    lastExportedAt: existing?.lastExportedAt ?? null,
    dataSize: new Blob([json]).size,
    imageCount: project.referenceImages.length,
    yearRange: [project.meta.yearMin, project.meta.yearMax],
    polityCount: project.polities.length,
    territoryCount: project.territories.length,
  };
}

// --- Project persistence (IndexedDB) ---

function stripImages(project: ChronoMapProject): ChronoMapProject {
  return {
    ...project,
    referenceImages: project.referenceImages.map(img => ({ ...img, src: '' })),
  };
}

export async function saveProject(projectId: string, project: ChronoMapProject): Promise<void> {
  const stripped = stripImages(project);
  await saveProjectData(projectId, JSON.stringify(stripped));

  for (const img of project.referenceImages) {
    if (img.src) await saveImage(projectId, img.id, img.src);
  }
}

export async function loadProject(projectId: string): Promise<ChronoMapProject | null> {
  const raw = await loadProjectData(projectId);
  if (!raw) return null;
  try {
    const project = JSON.parse(raw) as ChronoMapProject;
    const images = await loadProjectImages(projectId);
    if (images.size > 0) {
      project.referenceImages = project.referenceImages.map(img => ({
        ...img,
        src: images.get(img.id) ?? img.src,
      }));
    }
    return project;
  } catch {
    return null;
  }
}

export async function deleteProject(projectId: string): Promise<void> {
  await deleteProjectData(projectId);
  await deleteProjectImages(projectId);
}

export function updateIndex(index: WorkspaceIndex, entry: ProjectIndexEntry): WorkspaceIndex {
  const existing = index.projects.findIndex(p => p.id === entry.id);
  const projects = [...index.projects];
  if (existing >= 0) {
    projects[existing] = entry;
  } else {
    projects.push(entry);
  }
  return { ...index, projects };
}

export function removeFromIndex(index: WorkspaceIndex, projectId: string): WorkspaceIndex {
  return {
    ...index,
    projects: index.projects.filter(p => p.id !== projectId),
    activeProjectId: index.activeProjectId === projectId ? null : index.activeProjectId,
  };
}

// --- Migration from legacy single-project storage ---

export async function migrateFromLegacy(): Promise<{ id: string; project: ChronoMapProject } | null> {
  const raw = localStorage.getItem(LEGACY_AUTOSAVE_KEY);
  if (!raw) return null;

  let project: ChronoMapProject;
  try {
    project = JSON.parse(raw) as ChronoMapProject;
  } catch {
    return null;
  }

  const projectId = crypto.randomUUID();

  const legacyImages = await loadAllLegacyImages();
  if (legacyImages.size > 0) {
    project.referenceImages = project.referenceImages.map(img => ({
      ...img,
      src: legacyImages.get(img.id) ?? img.src,
    }));
  }

  await saveProject(projectId, project);

  for (const [imageId] of legacyImages) {
    await deleteLegacyImage(imageId);
  }

  const entry = buildIndexEntry(projectId, project, {
    createdAt: project.meta.createdAt ?? new Date().toISOString(),
    lastSavedAt: localStorage.getItem(LEGACY_TS_KEY) ?? new Date().toISOString(),
  });

  const index = createEmptyIndex();
  index.activeProjectId = projectId;
  index.projects.push(entry);
  saveWorkspaceIndex(index);

  localStorage.removeItem(LEGACY_AUTOSAVE_KEY);
  localStorage.removeItem(LEGACY_TS_KEY);

  return { id: projectId, project };
}

// --- Storage estimation ---

export async function estimateStorage(): Promise<{ used: number; quota: number } | null> {
  if (navigator.storage?.estimate) {
    const est = await navigator.storage.estimate();
    return { used: est.usage ?? 0, quota: est.quota ?? 0 };
  }
  return null;
}

// --- Index reconstruction fallback ---

export async function reconstructIndex(): Promise<WorkspaceIndex> {
  const ids = await loadAllProjectIds();
  const index = createEmptyIndex();

  for (const id of ids) {
    const project = await loadProject(id);
    if (project) {
      index.projects.push(buildIndexEntry(id, project));
    }
  }

  saveWorkspaceIndex(index);
  return index;
}

// --- Boot sequence ---

export async function initWorkspace(): Promise<{
  index: WorkspaceIndex;
  activeProject: { id: string; project: ChronoMapProject } | null;
}> {
  let index = loadWorkspaceIndex();

  if (!index) {
    const migrated = await migrateFromLegacy();
    if (migrated) {
      return {
        index: loadWorkspaceIndex()!,
        activeProject: migrated,
      };
    }

    const reconstructed = await reconstructIndex();
    if (reconstructed.projects.length > 0) {
      index = reconstructed;
    } else {
      index = createEmptyIndex();
      saveWorkspaceIndex(index);
      return { index, activeProject: null };
    }
  }

  if (index.activeProjectId) {
    const project = await loadProject(index.activeProjectId);
    if (project) {
      return { index, activeProject: { id: index.activeProjectId, project } };
    }
    index.activeProjectId = null;
    saveWorkspaceIndex(index);
  }

  return { index, activeProject: null };
}
