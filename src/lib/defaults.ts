import type { AppData, Task } from './types';
import { addDays, addMinutes, uid } from './utils';
import { createBlock, defaultPomodoroConfig } from './templates';

const iso = (date: Date): string => date.toISOString();

const makeTask = (input: Partial<Task> & { title: string; subjectId?: string }): Task => {
  const now = new Date().toISOString();
  return {
    id: uid(),
    title: input.title,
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
    order: input.order ?? Date.now(),
    createdAt: now,
    updatedAt: now,
    completedAt: input.completedAt,
  };
};

const welcomeDocument = () => {
  const now = new Date().toISOString();
  return {
    id: uid(),
    title: 'Welcome to Hafez',
    tags: ['getting-started'],
    template: 'university',
    favorite: true,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
    pages: [
      {
        id: uid(),
        title: 'Welcome to Hafez',
        blocks: [
          createBlock('heading1', 'Welcome to Hafez'),
          createBlock(
            'paragraph',
            'Hafez is your offline study desk: a focus timer, a task manager, a visual note workspace and a progress record — all stored on this computer. Nothing here leaves your machine unless you export it.',
          ),
          createBlock('heading2', 'Start here'),
          createBlock('checklist', 'Open <strong>Study</strong> and run a 25-minute Pomodoro', {
            checked: false,
          }),
          createBlock('checklist', 'Add this week’s deadlines in <strong>Tasks</strong>', {
            checked: false,
          }),
          createBlock('checklist', 'Rewrite a chapter from memory in <strong>Feynman mode</strong>', {
            checked: false,
          }),
          createBlock('checklist', 'Keep a page visible with <strong>MiniNote</strong> while you study elsewhere', {
            checked: false,
          }),
          createBlock('heading2', 'A note you can edit'),
          createBlock(
            'paragraph',
            'This page is a real VSnote document. Click anywhere and start typing. Use the toolbar to add headings, tables, callouts, code or images, and the right panel to adjust typography.',
          ),
          createBlock('callout', 'Shortcuts: <strong>Ctrl+N</strong> new note · <strong>Ctrl+Shift+N</strong> new task · <strong>Ctrl+Shift+M</strong> MiniNote · <strong>F11</strong> fullscreen.'),
          createBlock('heading2', 'Sample library'),
          createBlock(
            'paragraph',
            'The tasks, subjects and this note are sample content so the app is not empty on first launch. Remove everything from <strong>Settings → Data</strong> whenever you like.',
          ),
        ],
      },
      {
        id: uid(),
        title: 'Study method',
        blocks: [
          createBlock('heading1', 'The Feynman loop'),
          createBlock('numbered', 'Read one section of the material.'),
          createBlock('numbered', 'Close the material and write everything you remember.'),
          createBlock('numbered', 'Compare — Hafez scores textual coverage locally and shows what you missed.'),
          createBlock('numbered', 'Rewrite the weak parts. Repeat until you pass your target.'),
          createBlock('callout', 'The score measures wording overlap, not understanding. Use it as a mirror, not a grade.'),
        ],
      },
    ],
  };
};

export const createDefaultData = (): AppData => {
  const now = new Date();
  const subjects = [
    { id: uid(), name: 'Mathematics', color: '#3E6E64' },
    { id: uid(), name: 'Biology', color: '#4A6C8C' },
    { id: uid(), name: 'History', color: '#8A6A3F' },
    { id: uid(), name: 'Literature', color: '#7A5566' },
  ];
  const [math, biology, history] = subjects;

  const tasks: Task[] = [
    makeTask({
      title: 'Review integration by parts',
      description: 'Work through exercises 4.2 and write the two rules from memory.',
      subjectId: math.id,
      priority: 'high',
      deadline: iso(addMinutes(new Date().setHours(20, 0, 0, 0), 0)),
      estimatedMinutes: 45,
      tags: ['calculus', 'exam'],
      subtasks: [
        { id: uid(), title: 'Read the worked examples', done: true },
        { id: uid(), title: 'Solve 4.2 a–f', done: false },
        { id: uid(), title: 'Summarise the method', done: false },
      ],
      order: 1,
    }),
    makeTask({
      title: 'Lab report — photosynthesis',
      description: 'Results, graph and a short discussion of the light spectrum.',
      subjectId: biology.id,
      priority: 'urgent',
      deadline: iso(addDays(now, 2)),
      estimatedMinutes: 90,
      tags: ['lab'],
      order: 2,
    }),
    makeTask({
      title: 'Read chapter 7: the interwar years',
      subjectId: history.id,
      priority: 'medium',
      deadline: iso(addDays(now, 4)),
      estimatedMinutes: 60,
      tags: ['reading'],
      order: 3,
    }),
    makeTask({
      title: 'Plan the literature essay',
      description: 'Thesis statement and three supporting passages.',
      priority: 'low',
      deadline: iso(addDays(now, 6)),
      estimatedMinutes: 30,
      order: 4,
    }),
  ];

  const examStart = addDays(now, 9);
  examStart.setHours(9, 0, 0, 0);

  return {
    tasks,
    subjects,
    documents: [welcomeDocument()],
    sessions: [],
    events: [
      {
        id: uid(),
        title: 'Biology midterm',
        type: 'exam',
        start: statusIso(examStart),
        end: statusIso(addMinutes(examStart, 90)),
        allDay: false,
        subjectId: biology.id,
        notes: 'Chapters 1–7. Bring a calculator.',
        createdAt: new Date().toISOString(),
      },
    ],
    files: [],
    settings: {
      theme: 'light',
      accent: 'sage',
      uiScale: 1,
      reduceMotion: false,
      sidebarCollapsed: false,
      profileName: '',
      pomodoro: defaultPomodoroConfig,
      mini: {
        opacity: 0.94,
        zoom: 1,
        pinned: true,
        locked: false,
        alwaysOnTop: true,
        autoScroll: false,
        autoScrollSpeed: 1,
        fontScale: 1,
      },
      notificationsEnabled: true,
      miniShortcut: 'Ctrl+Shift+M',
      onboardingDone: false,
      lastBackupAt: undefined,
    },
    pomodoroRun: null,
    feynman: null,
    version: 1,
  };
};

const statusIso = (date: Date): string => date.toISOString();
