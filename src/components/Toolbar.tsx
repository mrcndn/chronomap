import { useEffect } from 'react';
import { useStore } from '../state/store';
import { createEmptyProject } from '../state/schema';
import { importProjectFromFile, saveProjectToFile, saveProjectAsFile } from '../utils/io';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import {
  Upload, Download,
  FilePlus, FolderInput, Save, LayoutGrid,
} from 'lucide-react';

function formatTimeAgo(iso: string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 5) return 'just now';
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

export function Toolbar() {
  const mode = useStore(s => s.mode);
  const projectName = useStore(s => s.project.meta.name);
  const activeProjectId = useStore(s => s.activeProjectId);
  const workspaceIndex = useStore(s => s.workspaceIndex);
  const project = useStore(s => s.project);
  const {
    setShowProjectSettings, setImportSource,
    setShowProjectManager, createAndOpenProject, markExported,
  } = useStore();

  const isEdit = mode === 'edit';

  const entry = workspaceIndex.projects.find(p => p.id === activeProjectId);
  const lastSaved = entry?.lastSavedAt;

  const handleSave = async () => {
    try { await saveProjectToFile(project); if (activeProjectId) markExported(activeProjectId); } catch { /* cancelled */ }
  };

  const handleSaveAs = async () => {
    try { await saveProjectAsFile(project); if (activeProjectId) markExported(activeProjectId); } catch { /* cancelled */ }
  };

  const handleLoad = async () => {
    try {
      const proj = await importProjectFromFile();
      await createAndOpenProject(proj);
    } catch { /* cancelled */ }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className={cn(
      'h-11 flex items-center px-4 gap-3 bg-surface border-b border-border shrink-0 z-[1000]',
      isEdit && 'bg-[#181e2a] border-b-2 border-b-accent/50',
    )}>
      <ToolBtn onClick={() => setShowProjectManager(true)} title="All Projects">
        <LayoutGrid size={14} />
      </ToolBtn>

      <button
        onClick={() => setShowProjectSettings(true)}
        className="flex items-center gap-2.5 hover:opacity-80 transition-opacity cursor-pointer"
        title="Project Settings"
      >
        <img src="/logo/logo.png" alt="" className="w-5 h-5" />
        <span className="text-sm font-semibold tracking-wide">{projectName}</span>
      </button>

      <div className="w-px h-5 bg-border" />

      <div className="flex items-center gap-1.5">
        <ToolBtn onClick={() => createAndOpenProject(createEmptyProject())}>
          <FilePlus size={14} /> New
        </ToolBtn>
        <ToolBtn onClick={handleLoad}>
          <Upload size={14} /> {t('loadProject')}
        </ToolBtn>
        <ToolBtn onClick={handleSave} title="Ctrl+S">
          <Save size={14} /> Save
        </ToolBtn>
        <ToolBtn onClick={handleSaveAs}>
          <Download size={14} /> Save As
        </ToolBtn>
        <ToolBtn onClick={async () => {
          try {
            const proj = await importProjectFromFile();
            setImportSource(proj);
          } catch { /* cancelled */ }
        }}>
          <FolderInput size={14} /> Import
        </ToolBtn>
      </div>

      {lastSaved && (
        <span className="ml-auto text-[10px] text-muted-foreground flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#2ecc71] shrink-0" />
          Saved {formatTimeAgo(lastSaved)}
        </span>
      )}
    </div>
  );
}

function ToolBtn({ children, onClick, title }: {
  children: React.ReactNode;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs border border-border text-muted-foreground bg-transparent hover:bg-white/5 hover:text-foreground hover:border-muted transition-all cursor-pointer"
    >
      {children}
    </button>
  );
}
