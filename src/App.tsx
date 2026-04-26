import { useEffect } from 'react';
import { useStore } from './state/store';
import { Toolbar } from './components/Toolbar';
import { Sidebar } from './components/Sidebar';
import { MapView } from './components/MapView';
import { TimeSlider } from './components/TimeSlider';
import { AlignSplitView } from './components/AlignSplitView';
import { ProjectSettingsModal } from './components/ProjectSettingsModal';
import { ImportModal } from './components/ImportModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { OnboardingWizard } from './components/OnboardingWizard';
import { DrawingHintBar } from './components/DrawingHintBar';
import { KeyboardShortcuts } from './components/KeyboardShortcuts';
import { ProjectManager } from './components/ProjectManager';
import { EraTransition } from './components/EraTransition';
function LoadingScreen() {
  return (
    <div className="flex flex-col h-screen bg-background items-center justify-center">
      <img src="/logo/logo.png" alt="ChronoMap" className="w-10 h-10 mb-3 animate-pulse" />
      <span className="text-xs text-muted-foreground">Loading…</span>
    </div>
  );
}

export function App() {
  const loading = useStore(s => s.loading);
  const init = useStore(s => s.init);

  useEffect(() => {
    init();
  }, [init]);

  if (loading) return <LoadingScreen />;

  return (
    <div className="flex flex-col h-screen bg-background text-foreground font-sans relative">
      <Toolbar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <MapView />
      </div>
      <TimeSlider />
      <AlignSplitView />
      <ProjectSettingsModal />
      <ImportModal />
      <DrawingHintBar />
      <EraTransition />
      <ConfirmDialog />
      <OnboardingWizard />
      <KeyboardShortcuts />
      <ProjectManager />
    </div>
  );
}
