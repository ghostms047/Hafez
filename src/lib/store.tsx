import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  AppData,
  CalendarEvent,
  CanvasState,
  FileItem,
  FeynmanSession,
  NotePage,
  PomodoroRun,
  Settings,
  StudyDocument,
  StudySession,
  Subject,
  Task,
} from './types';
import { createDefaultData } from './defaults';
import { canvasFromBlocks } from './canvas';
import { clearAppData, deleteBlob, loadAppData, putBlob, saveAppData } from './db';
import { createDocumentFromTemplate, createPage } from './templates';
import { addDays, uid } from './utils';

export type SaveState = 'idle' | 'saving' | 'saved';

interface StoreValue {
  data: AppData;
  ready: boolean;
  saveState: SaveState;
  flushSave: () => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => void;
  addSubject: (name: string, color: string) => Subject;
  deleteSubject: (id: string) => void;
  createTask: (input: Partial<Task> & { title: string }) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  reorderTasks: (orderedIds: string[]) => void;
  createDocument: (templateId: string, title?: string) => StudyDocument;
  updateDocument: (id: string, patch: Partial<StudyDocument>) => void;
  deleteDocument: (id: string) => void;
  duplicateDocument: (id: string) => void;
  setPageBlocks: (documentId: string, pageId: string, blocks: NotePage['blocks']) => void;
  setPageCanvas: (documentId: string, pageId: string, canvas: CanvasState) => void;
  addPage: (documentId: string, title?: string) => NotePage;
  deletePage: (documentId: string, pageId: string) => void;
  updatePage: (documentId: string, pageId: string, patch: Partial<NotePage>) => void;
  addSession: (session: Omit<StudySession, 'id'>) => StudySession;
  updateSession: (id: string, patch: Partial<StudySession>) => void;
  saveEvent: (event: Partial<CalendarEvent> & { title: string }) => CalendarEvent;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (id: string) => void;
  addFile: (item: Omit<FileItem, 'id' | 'createdAt'>, blob?: Blob) => FileItem;
  deleteFile: (id: string) => void;
  setPomodoroRun: (run: PomodoroRun | null) => void;
  updatePomodoroRun: (patch: Partial<PomodoroRun>) => void;
  setFeynmanSession: (session: FeynmanSession | null) => void;
  updateFeynmanSession: (patch: Partial<FeynmanSession>) => void;
  resetData: () => Promise<void>;
  replaceData: (data: AppData) => void;
  loadSampleData: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

const repairData = (data: AppData): AppData => {
  const now = Date.now();
  const sessions = data.sessions.map((session) => {
    if (session.endedAt) return session;
    const started = new Date(session.startedAt).getTime();
    // A session without an end was cut off; close it at the planned length
    // instead of losing the record (crash/power-loss recovery).
    const plannedEnd = started + session.plannedMinutes * 60000;
    const endedAt = new Date(Math.min(now, Math.max(plannedEnd, started + 60000))).toISOString();
    return {
      ...session,
      endedAt,
      actualSeconds: Math.max(1, Math.round((new Date(endedAt).getTime() - started) / 1000)),
      interrupted: true,
    };
  });
  // Pages created before the canvas redesign (or imported from an old backup)
  // are converted once so VSnote always has a board to draw.
  const documents = data.documents.map((doc) => ({
    ...doc,
    pages: doc.pages.map((page) =>
      page.canvas ? page : { ...page, canvas: canvasFromBlocks(page) },
    ),
  }));
  return { ...data, sessions, documents, version: 1 };
};

export const StoreProvider = ({ children }: { children: ReactNode }) => {
  const [data, setData] = useState<AppData | null>(null);
  const [ready, setReady] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const dataRef = useRef<AppData | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void (async () => {
      const stored = await loadAppData();
      const next = repairData(stored ?? createDefaultData());
      if (!active) return;
      dataRef.current = next;
      setData(next);
      setReady(true);
      if (!stored) await saveAppData(next);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    dataRef.current = data;
    if (!data || !ready) return;
    setSaveState('saving');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      void saveAppData(data).then(() => setSaveState('saved'));
    }, 300);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [data, ready]);

  useEffect(() => {
    const flush = () => {
      const current = dataRef.current;
      if (current) void saveAppData(current);
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', flush);
    };
  }, []);

  const mutate = useCallback((updater: (current: AppData) => AppData) => {
    setData((current) => (current ? updater(current) : current));
  }, []);

  const flushSave = useCallback(async () => {
    const current = dataRef.current;
    if (current) {
      await saveAppData(current);
      setSaveState('saved');
    }
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      mutate((current) => ({ ...current, settings: { ...current.settings, ...patch } }));
    },
    [mutate],
  );

  const addSubject = useCallback(
    (name: string, color: string) => {
      const subject: Subject = { id: uid(), name, color };
      mutate((current) => ({ ...current, subjects: [...current.subjects, subject] }));
      return subject;
    },
    [mutate],
  );

  const deleteSubject = useCallback(
    (id: string) => {
      mutate((current) => ({
        ...current,
        subjects: current.subjects.filter((subject) => subject.id !== id),
        tasks: current.tasks.map((task) =>
          task.subjectId === id ? { ...task, subjectId: undefined } : task,
        ),
        documents: current.documents.map((doc) =>
          doc.subjectId === id ? { ...doc, subjectId: undefined } : doc,
        ),
      }));
    },
    [mutate],
  );

  const createTask = useCallback(
    (input: Partial<Task> & { title: string }) => {
      const now = new Date().toISOString();
      const task: Task = {
        id: uid(),
        title: input.title.trim() || 'Untitled task',
        description: input.description ?? '',
        subjectId: input.subjectId,
        category: input.category ?? '',
        priority: input.priority ?? 'medium',
        status: input.status ?? 'todo',
        deadline: input.deadline,
        startDate: input.startDate,
        estimatedMinutes: input.estimatedMinutes,
        subtasks: input.subtasks ?? [],
        recurrence: input.recurrence ?? 'none',
        tags: input.tags ?? [],
        notes: input.notes ?? '',
        attachmentIds: input.attachmentIds ?? [],
        reminderAt: input.reminderAt,
        reminderSound: input.reminderSound ?? true,
        order: Date.now(),
        createdAt: now,
        updatedAt: now,
      };
      mutate((current) => ({ ...current, tasks: [task, ...current.tasks] }));
      return task;
    },
    [mutate],
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      mutate((current) => {
        const now = new Date().toISOString();
        const target = current.tasks.find((task) => task.id === id);
        if (!target) return current;
        const wasCompleted = target.status === 'completed';
        const nextStatus = patch.status ?? target.status;
        const updated: Task = {
          ...target,
          ...patch,
          updatedAt: now,
          completedAt:
            nextStatus === 'completed'
              ? wasCompleted
                ? target.completedAt
                : now
              : undefined,
        };
        let tasks = current.tasks.map((task) => (task.id === id ? updated : task));
        // Completing a recurring task schedules its next occurrence.
        if (nextStatus === 'completed' && !wasCompleted && target.recurrence !== 'none') {
          const base = target.deadline ? new Date(target.deadline) : new Date();
          const next = target.recurrence === 'daily'
            ? addDays(base, 1)
            : target.recurrence === 'weekly'
              ? addDays(base, 7)
              : new Date(base.getFullYear(), base.getMonth() + 1, base.getDate());
          tasks = [
            {
              ...target,
              id: uid(),
              status: 'todo',
              completedAt: undefined,
              deadline: next.toISOString(),
              reminderAt: target.reminderAt
                ? new Date(new Date(target.reminderAt).getTime() + (next.getTime() - base.getTime())).toISOString()
                : undefined,
              reminderFiredAt: undefined,
              subtasks: target.subtasks.map((subtask) => ({ ...subtask, done: false })),
              createdAt: now,
              updatedAt: now,
              order: Date.now() + 1,
            },
            ...tasks,
          ];
        }
        return { ...current, tasks };
      });
    },
    [mutate],
  );

  const deleteTask = useCallback(
    (id: string) => {
      mutate((current) => ({ ...current, tasks: current.tasks.filter((task) => task.id !== id) }));
    },
    [mutate],
  );

  const reorderTasks = useCallback(
    (orderedIds: string[]) => {
      mutate((current) => {
        const map = new Map(current.tasks.map((task) => [task.id, task]));
        const tasks = orderedIds
          .map((id, index) => {
            const task = map.get(id);
            return task ? { ...task, order: index } : null;
          })
          .filter((task): task is Task => Boolean(task));
        return { ...current, tasks };
      });
    },
    [mutate],
  );

  const createDocument = useCallback(
    (templateId: string, title?: string) => {
      const doc = createDocumentFromTemplate(templateId, title);
      mutate((current) => ({ ...current, documents: [doc, ...current.documents] }));
      return doc;
    },
    [mutate],
  );

  const updateDocument = useCallback(
    (id: string, patch: Partial<StudyDocument>) => {
      // Merely opening a document must not mark it as edited.
      const touchesContent = Object.keys(patch).some((key) => key !== 'lastOpenedAt');
      mutate((current) => ({
        ...current,
        documents: current.documents.map((doc) =>
          doc.id === id
            ? {
                ...doc,
                ...patch,
                updatedAt: touchesContent ? new Date().toISOString() : doc.updatedAt,
              }
            : doc,
        ),
      }));
    },
    [mutate],
  );

  const deleteDocument = useCallback(
    (id: string) => {
      mutate((current) => ({
        ...current,
        documents: current.documents.filter((doc) => doc.id !== id),
        settings: {
          ...current.settings,
          mini: current.settings.mini.documentId === id
            ? { ...current.settings.mini, documentId: undefined, pageId: undefined }
            : current.settings.mini,
        },
      }));
    },
    [mutate],
  );

  const duplicateDocument = useCallback(
    (id: string) => {
      mutate((current) => {
        const source = current.documents.find((doc) => doc.id === id);
        if (!source) return current;
        const clone: StudyDocument = {
          ...source,
          id: uid(),
          title: `${source.title} (copy)`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          pages: source.pages.map((page) => ({
            ...page,
            id: uid(),
            blocks: page.blocks.map((block) => ({ ...block, id: uid() })),
          })),
        };
        return { ...current, documents: [clone, ...current.documents] };
      });
    },
    [mutate],
  );

  const setPageBlocks = useCallback(
    (documentId: string, pageId: string, blocks: NotePage['blocks']) => {
      mutate((current) => ({
        ...current,
        documents: current.documents.map((doc) =>
          doc.id === documentId
            ? {
                ...doc,
                updatedAt: new Date().toISOString(),
                pages: doc.pages.map((page) => (page.id === pageId ? { ...page, blocks } : page)),
              }
            : doc,
        ),
      }));
    },
    [mutate],
  );

  const setPageCanvas = useCallback(
    (documentId: string, pageId: string, canvas: CanvasState) => {
      mutate((current) => ({
        ...current,
        documents: current.documents.map((doc) =>
          doc.id === documentId
            ? {
                ...doc,
                updatedAt: new Date().toISOString(),
                pages: doc.pages.map((page) =>
                  page.id === pageId ? { ...page, canvas } : page,
                ),
              }
            : doc,
        ),
      }));
    },
    [mutate],
  );

  const addPage = useCallback(
    (documentId: string, title?: string) => {
      const created = createPage(title ?? 'Board');
      mutate((current) => ({
        ...current,
        documents: current.documents.map((doc) =>
          doc.id === documentId
            ? {
                ...doc,
                updatedAt: new Date().toISOString(),
                pages: [...doc.pages, created],
              }
            : doc,
        ),
      }));
      return created;
    },
    [mutate],
  );

  const deletePage = useCallback(
    (documentId: string, pageId: string) => {
      mutate((current) => ({
        ...current,
        documents: current.documents.map((doc) => {
          if (doc.id !== documentId || doc.pages.length <= 1) return doc;
          return { ...doc, pages: doc.pages.filter((page) => page.id !== pageId) };
        }),
      }));
    },
    [mutate],
  );

  const updatePage = useCallback(
    (documentId: string, pageId: string, patch: Partial<NotePage>) => {
      mutate((current) => ({
        ...current,
        documents: current.documents.map((doc) =>
          doc.id === documentId
            ? {
                ...doc,
                updatedAt: new Date().toISOString(),
                pages: doc.pages.map((page) => (page.id === pageId ? { ...page, ...patch } : page)),
              }
            : doc,
        ),
      }));
    },
    [mutate],
  );

  const addSession = useCallback(
    (session: Omit<StudySession, 'id'>) => {
      const record: StudySession = { ...session, id: uid() };
      mutate((current) => ({ ...current, sessions: [record, ...current.sessions] }));
      return record;
    },
    [mutate],
  );

  const updateSession = useCallback(
    (id: string, patch: Partial<StudySession>) => {
      mutate((current) => ({
        ...current,
        sessions: current.sessions.map((session) =>
          session.id === id ? { ...session, ...patch } : session,
        ),
      }));
    },
    [mutate],
  );

  const saveEvent = useCallback(
    (event: Partial<CalendarEvent> & { title: string }) => {
      const record: CalendarEvent = {
        id: event.id ?? uid(),
        title: event.title,
        type: event.type ?? 'event',
        start: event.start ?? new Date().toISOString(),
        end: event.end,
        allDay: event.allDay ?? false,
        subjectId: event.subjectId,
        notes: event.notes ?? '',
        createdAt: event.createdAt ?? new Date().toISOString(),
      };
      mutate((current) => {
        const exists = current.events.some((item) => item.id === record.id);
        return {
          ...current,
          events: exists
            ? current.events.map((item) => (item.id === record.id ? record : item))
            : [...current.events, record],
        };
      });
      return record;
    },
    [mutate],
  );

  const updateEvent = useCallback(
    (id: string, patch: Partial<CalendarEvent>) => {
      mutate((current) => ({
        ...current,
        events: current.events.map((event) => (event.id === id ? { ...event, ...patch } : event)),
      }));
    },
    [mutate],
  );

  const deleteEvent = useCallback(
    (id: string) => {
      mutate((current) => ({ ...current, events: current.events.filter((event) => event.id !== id) }));
    },
    [mutate],
  );

  const addFile = useCallback(
    (item: Omit<FileItem, 'id' | 'createdAt'>, blob?: Blob) => {
      const record: FileItem = { ...item, id: uid(), createdAt: new Date().toISOString() };
      if (blob) void putBlob(record.id, blob);
      mutate((current) => ({ ...current, files: [record, ...current.files] }));
      return record;
    },
    [mutate],
  );

  const deleteFile = useCallback(
    (id: string) => {
      void deleteBlob(id);
      mutate((current) => ({
        ...current,
        files: current.files.filter((file) => file.id !== id),
        tasks: current.tasks.map((task) =>
          task.attachmentIds.includes(id)
            ? { ...task, attachmentIds: task.attachmentIds.filter((attachment) => attachment !== id) }
            : task,
        ),
      }));
    },
    [mutate],
  );

  const setPomodoroRun = useCallback(
    (run: PomodoroRun | null) => {
      mutate((current) => ({ ...current, pomodoroRun: run }));
    },
    [mutate],
  );

  const updatePomodoroRun = useCallback(
    (patch: Partial<PomodoroRun>) => {
      mutate((current) =>
        current.pomodoroRun ? { ...current, pomodoroRun: { ...current.pomodoroRun, ...patch } } : current,
      );
    },
    [mutate],
  );

  const setFeynmanSession = useCallback(
    (session: FeynmanSession | null) => {
      mutate((current) => ({ ...current, feynman: session }));
    },
    [mutate],
  );

  const updateFeynmanSession = useCallback(
    (patch: Partial<FeynmanSession>) => {
      mutate((current) =>
        current.feynman ? { ...current, feynman: { ...current.feynman, ...patch } } : current,
      );
    },
    [mutate],
  );

  const resetData = useCallback(async () => {
    await clearAppData();
    const fresh = createDefaultData();
    setData(fresh);
    await saveAppData(fresh);
  }, []);

  const replaceData = useCallback((incoming: AppData) => {
    const repaired = repairData({ ...incoming, version: 1 });
    setData(repaired);
    void saveAppData(repaired);
  }, []);

  const loadSampleData = useCallback(() => {
    const sample = createDefaultData();
    setData((current) =>
      current
        ? {
            ...current,
            tasks: [...sample.tasks, ...current.tasks],
            subjects: [...current.subjects, ...sample.subjects],
            events: [...current.events, ...sample.events],
            documents: [...current.documents, ...sample.documents],
          }
        : sample,
    );
  }, []);

  const value = useMemo<StoreValue | null>(
    () =>
      data
        ? {
            data,
            ready,
            saveState,
            flushSave,
            updateSettings,
            addSubject,
            deleteSubject,
            createTask,
            updateTask,
            deleteTask,
            reorderTasks,
            createDocument,
            updateDocument,
            deleteDocument,
            duplicateDocument,
            setPageBlocks,
            setPageCanvas,
            addPage,
            deletePage,
            updatePage,
            addSession,
            updateSession,
            saveEvent,
            updateEvent,
            deleteEvent,
            addFile,
            deleteFile,
            setPomodoroRun,
            updatePomodoroRun,
            setFeynmanSession,
            updateFeynmanSession,
            resetData,
            replaceData,
            loadSampleData,
          }
        : null,
    [
      data,
      ready,
      saveState,
      flushSave,
      updateSettings,
      addSubject,
      deleteSubject,
      createTask,
      updateTask,
      deleteTask,
      reorderTasks,
      createDocument,
      updateDocument,
      deleteDocument,
      duplicateDocument,
      setPageBlocks,
      setPageCanvas,
      addPage,
      deletePage,
      updatePage,
      addSession,
      updateSession,
      saveEvent,
      updateEvent,
      deleteEvent,
      addFile,
      deleteFile,
      setPomodoroRun,
      updatePomodoroRun,
      setFeynmanSession,
      updateFeynmanSession,
      resetData,
      replaceData,
      loadSampleData,
    ],
  );

  if (!value) {
    return (
      <div className="boot-screen">
        <div className="boot-mark">H</div>
        <p>Opening your workspace…</p>
      </div>
    );
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export const useStore = (): StoreValue => {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used inside StoreProvider');
  return context;
};
