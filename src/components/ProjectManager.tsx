import { useState, useEffect } from 'react';
import { useStore } from '../state/store';
import { createEmptyProject } from '../state/schema';
import { importProjectFromFile, saveProjectAsFile } from '../utils/io';
import { estimateStorage, loadProject as loadFromIDB, type ProjectIndexEntry } from '../utils/workspace';
import { confirmDialog } from './ConfirmDialog';
import {
  Plus, Upload, BookOpen, Trash2, Copy,
  Download, MapPin, Calendar, Database, HardDrive, Info,
} from 'lucide-react';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTimeAgo(iso: string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 5) return 'just now';
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

function ProjectCard({ entry, isActive, onOpen, onDelete, onExport, onDuplicate }: {
  entry: ProjectIndexEntry;
  isActive: boolean;
  onOpen: () => void;
  onDelete: () => void;
  onExport: () => void;
  onDuplicate: () => void;
}) {
  return (
    <div className={`group relative flex flex-col bg-surface-raised border rounded-xl p-4 transition-all hover:border-muted ${
      isActive ? 'border-accent/40' : 'border-border'
    }`}>
      {isActive && (
        <span className="absolute top-2.5 right-2.5 text-[9px] uppercase tracking-wider font-bold text-accent bg-accent/10 px-1.5 py-0.5 rounded">
          Active
        </span>
      )}

      <h3 className="text-sm font-semibold text-foreground truncate pr-12">{entry.name}</h3>

      <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <Calendar size={11} />
          {entry.yearRange[0]}–{entry.yearRange[1]}
        </span>
        <span className="flex items-center gap-1">
          <MapPin size={11} />
          {entry.polityCount} polities
        </span>
      </div>

      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <Database size={11} />
          {formatBytes(entry.dataSize)}
        </span>
        <span>{entry.territoryCount} territories</span>
        {entry.imageCount > 0 && <span>{entry.imageCount} images</span>}
      </div>

      <div className="mt-2 text-[10px] text-muted">
        Saved {formatTimeAgo(entry.lastSavedAt)}
        {entry.lastExportedAt && (
          <span className="ml-2">· Exported {formatTimeAgo(entry.lastExportedAt)}</span>
        )}
      </div>

      <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-border">
        <button
          onClick={onOpen}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-accent text-background border border-accent hover:bg-accent-hover transition-colors cursor-pointer"
        >
          Open
        </button>
        <ActionBtn onClick={onExport} title="Export to file"><Download size={13} /></ActionBtn>
        <ActionBtn onClick={onDuplicate} title="Duplicate"><Copy size={13} /></ActionBtn>
        <ActionBtn onClick={onDelete} title="Delete" danger><Trash2 size={13} /></ActionBtn>
      </div>
    </div>
  );
}

function ActionBtn({ children, onClick, title, danger }: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`p-1.5 rounded-md border border-border transition-colors cursor-pointer ${
        danger
          ? 'text-muted-foreground hover:text-danger hover:border-danger/40 hover:bg-danger/5'
          : 'text-muted-foreground hover:text-foreground hover:bg-white/5'
      }`}
    >
      {children}
    </button>
  );
}

function StorageBar() {
  const [storage, setStorage] = useState<{ used: number; quota: number } | null>(null);

  useEffect(() => {
    estimateStorage().then(setStorage);
  }, []);

  if (!storage || !storage.quota) return null;

  const pct = Math.min(100, (storage.used / storage.quota) * 100);

  return (
    <div className="flex items-center gap-2 text-[10px] text-muted">
      <HardDrive size={11} />
      <span>{formatBytes(storage.used)} used</span>
      <div className="w-20 h-1.5 rounded-full bg-border overflow-hidden">
        <div
          className="h-full rounded-full bg-accent/60 transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function ProjectManager() {
  const showProjectManager = useStore(s => s.showProjectManager);
  const index = useStore(s => s.workspaceIndex);
  const activeProjectId = useStore(s => s.activeProjectId);
  const {
    openProject, createAndOpenProject, deleteProjectFromWorkspace,
    duplicateProject, markExported,
  } = useStore();
  const project = useStore(s => s.project);

  if (!showProjectManager) return null;

  const sorted = [...index.projects].sort(
    (a, b) => new Date(b.lastSavedAt).getTime() - new Date(a.lastSavedAt).getTime(),
  );

  const handleNew = () => {
    createAndOpenProject(createEmptyProject());
  };

  const handleOpenFile = async () => {
    try {
      const proj = await importProjectFromFile();
      await createAndOpenProject(proj);
    } catch { /* cancelled */ }
  };

  const handleExample = async (url: string) => {
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const proj = await res.json();
      await createAndOpenProject(proj);
    } catch { /* failed */ }
  };

  const handleDelete = async (entry: ProjectIndexEntry) => {
    const ok = await confirmDialog({
      title: 'Delete Project',
      message: `Permanently delete "${entry.name}"? This will free approximately ${formatBytes(entry.dataSize)}.`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    await deleteProjectFromWorkspace(entry.id);
  };

  const handleExport = async (entry: ProjectIndexEntry) => {
    try {
      const proj = entry.id === activeProjectId ? project : await loadFromIDB(entry.id);
      if (!proj) return;
      await saveProjectAsFile(proj);
      markExported(entry.id);
    } catch { /* cancelled */ }
  };

  const handleDuplicate = async (projectId: string) => {
    await duplicateProject(projectId);
  };

  return (
    <div className="fixed inset-0 z-[5000] flex flex-col bg-background overflow-y-auto">
      <div className="w-full max-w-3xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <img src="/logo/logo.png" alt="ChronoMap" className="w-6 h-6" />
            <div>
              <h1 className="text-lg font-bold text-foreground">ChronoMap</h1>
              <p className="text-[11px] text-muted-foreground">Historical border mapping tool</p>
            </div>
          </div>
          <StorageBar />
        </div>

        {/* Projects header */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-foreground">
            Your Projects
            {sorted.length > 0 && (
              <span className="ml-2 text-muted-foreground font-normal">({sorted.length})</span>
            )}
          </h2>
          <button
            onClick={handleNew}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-accent text-background border border-accent hover:bg-accent-hover transition-colors cursor-pointer"
          >
            <Plus size={13} /> New Project
          </button>
        </div>

        {/* Project grid */}
        {sorted.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
            {sorted.map(entry => (
              <ProjectCard
                key={entry.id}
                entry={entry}
                isActive={entry.id === activeProjectId}
                onOpen={() => openProject(entry.id)}
                onDelete={() => handleDelete(entry)}
                onExport={() => handleExport(entry)}
                onDuplicate={() => handleDuplicate(entry.id)}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-12 mb-8 border border-dashed border-border rounded-xl">
            <img src="/logo/logo.png" alt="" className="w-8 h-8 mx-auto mb-3 opacity-40" />
            <p className="text-sm text-muted-foreground mb-1">No projects yet</p>
            <p className="text-xs text-muted">Create a new project or open an existing file to get started.</p>
          </div>
        )}

        {/* Actions */}
        <div className="space-y-2 mb-8">
          <button
            onClick={handleOpenFile}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-muted hover:bg-white/[0.02] transition-all cursor-pointer"
          >
            <Upload size={16} />
            Open a .chronomap.json file
          </button>

          <div className="flex gap-2">
            <button
              onClick={() => handleExample('/examples/ottoman_rise.chronomap.json')}
              className="flex-1 flex items-center gap-2 px-4 py-3 rounded-xl border border-border text-xs text-muted-foreground hover:text-foreground hover:border-muted hover:bg-white/[0.02] transition-all cursor-pointer"
            >
              <BookOpen size={14} />
              Example: Ottoman Rise
            </button>
            <button
              onClick={() => handleExample('/examples/roman_empire.chronomap.json')}
              className="flex-1 flex items-center gap-2 px-4 py-3 rounded-xl border border-border text-xs text-muted-foreground hover:text-foreground hover:border-muted hover:bg-white/[0.02] transition-all cursor-pointer"
            >
              <BookOpen size={14} />
              Example: Roman Empire
            </button>
          </div>
        </div>

        {/* Info notice */}
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-surface border border-border text-[11px] text-muted-foreground">
          <Info size={14} className="shrink-0 mt-0.5 text-muted" />
          <p>
            Your projects are stored in this browser's local storage. To keep a backup or share your work,
            export projects as <code className="text-foreground/70">.chronomap.json</code> files.
          </p>
        </div>
      </div>
    </div>
  );
}
