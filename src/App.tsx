import { useCallback, useEffect, useMemo, useState } from 'react';
import { useStore } from './lib/store';
import { NavContext, type NavApi } from './lib/nav';
import type { Route, Task } from './lib/types';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';
import { TaskDialog } from './components/TaskDialog';
import { MiniNoteSurface } from './components/MiniNote';
import { HomePage } from './pages/Home';
import { TasksPage } from './pages/Tasks';
import { StudyPage } from './pages/Study';
import { VsnotePage } from './pages/Vsnote';
import { CalendarPage } from './pages/Calendar';
import { ProgressPage } from './pages/Progress';
import { FilesPage } from './pages/Files';
import { SettingsPage } from './pages/Settings';
import { usePomodoroEngine } from './hooks/usePomodoroEngine';
import { useReminders } from './hooks/useReminders';
import { desktop } from './lib/desktop';
import { useToast } from './components/ui';

const ROUTE_LABELS: Record<Route, string> = {
  home: 'Home',
  study: 'Study',
  tasks: 'Tasks',
  vsnote: 'VSnote',
  calendar: 'Calendar',
  progress: 'Progress',
  files: 'Files',
  settings: 'Settings',
};

const readStoredRoute = (): Route => {
  const stored = localStorage.getItem('hafez:route');
  if (stored && stored in ROUTE_LABELS) return stored as Route;
  return 'home';
};

export const App = () => {
  const { data, createDocument, flushSave, saveState } = useStore();
  const toast = useToast();
  const [route, setRoute] = useState<Route>(readStoredRoute);
  const [taskDialog, setTaskDialog] = useState<{ open: boolean; task: Task | null }>({
    open: false,
    task: null,
  });
  const [noteFocusId, setNoteFocusId] = useState<string | undefined>();
  const [studyTask, setStudyTask] = useState<Task | null>(null);
  const [miniOpen, setMiniOpen] = useState(false);

  const { settings } = data;

  usePomodoroEngine();
  useReminders();

  /* theme ------------------------------------------------------------- */
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved =
        settings.theme === 'system' ? (media.matches ? 'dark' : 'light') : settings.theme;
      root.dataset.theme = resolved;
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings.theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.accent = settings.accent;
    root.dataset.reduceMotion = settings.reduceMotion ? 'true' : 'false';
    root.style.setProperty('--ui-scale', String(settings.uiScale));
    root.lang = 'en';
  }, [settings.accent, settings.reduceMotion, settings.uiScale]);

  useEffect(() => {
    localStorage.setItem('hafez:route', route);
  }, [route]);

  const navigate = useCallback((next: Route) => {
    setRoute(next);
    document.querySelector('.main')?.scrollTo({ top: 0 });
  }, []);

  const openTaskDialog = useCallback((task?: Task | null) => {
    setTaskDialog({ open: true, task: task ?? null });
  }, []);

  const openNote = useCallback(
    (documentId?: string) => {
      setNoteFocusId(documentId);
      navigate('vsnote');
    },
    [navigate],
  );

  const openMiniNote = useCallback(() => {
    const bridge = desktop();
    if (bridge) {
      void bridge.miniNote.isOpen().then((open) => {
        if (open) bridge.miniNote.close();
        else bridge.miniNote.open();
      });
      return;
    }
    setMiniOpen((value) => !value);
  }, []);

  const startTaskStudy = useCallback(
    (task: Task) => {
      setStudyTask(task);
      navigate('study');
    },
    [navigate],
  );

  /* global shortcuts -------------------------------------------------- */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const meta = event.ctrlKey || event.metaKey;
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable === true;

      if (meta && event.shiftKey && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        openTaskDialog(null);
        return;
      }
      if (meta && !event.shiftKey && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        const doc = createDocument('blank');
        openNote(doc.id);
        return;
      }
      if (meta && !event.shiftKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void flushSave().then(() => toast('All changes saved locally', 'success'));
        return;
      }
      if (meta && event.shiftKey && event.key.toLowerCase() === 'm') {
        event.preventDefault();
        openMiniNote();
        return;
      }
      if (meta && !event.shiftKey && event.key.toLowerCase() === 'f') {
        const search = document.querySelector<HTMLInputElement>('[data-search-input]');
        if (search) {
          event.preventDefault();
          search.focus();
          search.select();
        }
        return;
      }
      if (event.key === 'F11') {
        event.preventDefault();
        const bridge = desktop();
        if (bridge) {
          void bridge.window.isFullscreen().then((value) => bridge.window.setFullscreen(!value));
        } else {
          void (document.fullscreenElement
            ? document.exitFullscreen()
            : document.documentElement.requestFullscreen());
        }
        return;
      }
      if (meta && /^[1-8]$/.test(event.key)) {
        event.preventDefault();
        const order: Route[] = ['home', 'study', 'tasks', 'vsnote', 'calendar', 'progress', 'files', 'settings'];
        navigate(order[Number(event.key) - 1]);
        return;
      }
      if (event.key === 'Escape' && !typing) {
        const main = document.querySelector('.main');
        main?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [createDocument, flushSave, navigate, openMiniNote, openNote, openTaskDialog, toast]);

  const navValue = useMemo<NavApi>(
    () => ({
      route,
      navigate,
      openTaskDialog,
      openNote,
      openMiniNote,
      studyTask: startTaskStudy,
    }),
    [navigate, openMiniNote, openNote, openTaskDialog, route, startTaskStudy],
  );

  const page = useMemo(() => {
    switch (route) {
      case 'home':
        return <HomePage />;
      case 'tasks':
        return <TasksPage />;
      case 'study':
        return <StudyPage initialTask={studyTask} />;
      case 'vsnote':
        return <VsnotePage initialDocumentId={noteFocusId} />;
      case 'calendar':
        return <CalendarPage />;
      case 'progress':
        return <ProgressPage />;
      case 'files':
        return <FilesPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <HomePage />;
    }
  }, [noteFocusId, route, studyTask]);

  const showSave = saveState === 'saving';

  return (
    <NavContext.Provider value={navValue}>
      <div className="app">
        <TitleBar context={ROUTE_LABELS[route]} saving={showSave} />
        <div className="app-body">
          <Sidebar />
          <main className={route === 'vsnote' ? 'main main--flush' : 'main'}>{page}</main>
        </div>
      </div>
      <TaskDialog
        open={taskDialog.open}
        task={taskDialog.task}
        onClose={() => setTaskDialog({ open: false, task: null })}
      />
      {miniOpen ? <MiniNoteSurface variant="floating" onClose={() => setMiniOpen(false)} /> : null}
      <span className="sr-only" aria-live="polite">
        {showSave ? 'Saving changes' : 'Changes saved'}
      </span>
    </NavContext.Provider>
  );
};
