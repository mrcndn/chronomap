import type { ChronoMapProject } from '../state/schema';

let fileHandle: FileSystemFileHandle | null = null;

export function hasFileHandle(): boolean {
  return fileHandle !== null;
}

export function getFileName(): string | null {
  return fileHandle?.name ?? null;
}

export function clearFileHandle(): void {
  fileHandle = null;
}

async function writeToHandle(handle: FileSystemFileHandle, project: ChronoMapProject): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(JSON.stringify(project, null, 2));
  await writable.close();
}

export async function saveProjectToFile(project: ChronoMapProject): Promise<void> {
  if (fileHandle) {
    await writeToHandle(fileHandle, project);
  } else {
    await saveProjectAsFile(project);
  }
}

export async function saveProjectAsFile(project: ChronoMapProject): Promise<void> {
  const name = project.meta.name.toLowerCase().replace(/\s+/g, '_');
  if ('showSaveFilePicker' in window) {
    const handle = await (window as any).showSaveFilePicker({
      suggestedName: `${name}.chronomap.json`,
      types: [{
        description: 'ChronoMap Project',
        accept: { 'application/json': ['.chronomap.json', '.json'] },
      }],
    });
    fileHandle = handle;
    await writeToHandle(handle, project);
  } else {
    downloadProject(project);
  }
}

export function downloadProject(project: ChronoMapProject): void {
  const name = project.meta.name.toLowerCase().replace(/\s+/g, '_');
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.chronomap.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importProjectFromFile(): Promise<ChronoMapProject> {
  if ('showOpenFilePicker' in window) {
    const [handle] = await (window as any).showOpenFilePicker({
      types: [{
        description: 'ChronoMap Project',
        accept: { 'application/json': ['.chronomap.json', '.json'] },
      }],
    });
    fileHandle = handle;
    const file = await handle.getFile();
    const text = await file.text();
    return JSON.parse(text) as ChronoMapProject;
  }

  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.chronomap.json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return reject(new Error('No file selected'));
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const project = JSON.parse(reader.result as string) as ChronoMapProject;
          resolve(project);
        } catch {
          reject(new Error('Invalid JSON file'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    };
    input.click();
  });
}

export async function loadProjectFromUrl(url: string): Promise<ChronoMapProject> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch: ${res.status}`);
  return res.json();
}
