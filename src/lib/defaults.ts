import type { AppData, CanvasNode, CanvasState, Task } from './types';
import { addDays, addMinutes, uid } from './utils';
import { defaultPomodoroConfig } from './templates';
import { connectNodes, createNode, defaultViewport } from './canvas';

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
  let canvas: CanvasState = {
    nodes: [],
    connectors: [],
    groups: [],
    viewport: defaultViewport(),
  };
  const add = (node: CanvasNode): CanvasNode => {
    canvas = { ...canvas, nodes: [...canvas.nodes, node] };
    return node;
  };
  const link = (from: CanvasNode, to: CanvasNode) => {
    canvas = connectNodes(canvas, from.id, to.id);
  };

  const title = add(createNode('heading', 64, 48, { text: 'Welcome to Hafez', width: 420, height: 58 }));
  const intro = add(
    createNode('text', 64, 116, {
      text:
        '<p>Hafez is your offline study board: a focus timer, tasks, a visual note canvas and a progress record — all stored on this computer.</p>',
      width: 520,
      height: 96,
    }),
  );
  const start = add(
    createNode('note', 64, 260, {
      text:
        '<p><strong>Start here</strong></p><ul class="cv-list"><li>Run a Pomodoro in Study</li><li>Add this week’s deadlines</li><li>Rewrite a chapter from memory</li><li>Keep a board visible in MiniNote</li></ul>',
      width: 300,
      height: 196,
    }),
  );
  const card = add(
    createNode('definition', 470, 250, {
      text: 'A canvas card. Drag it, resize it from the corner handles, and connect it with the dot on its right edge.',
      width: 310,
      height: 210,
    }),
  );
  const tip = add(
    createNode('important', 860, 250, {
      label: 'TIP',
      text: 'Double-click empty canvas to write. Tab adds a child card, Enter adds a sibling. Right-click a card for more actions.',
      width: 300,
      height: 186,
    }),
  );
  const checklist = add(
    createNode('checklist', 470, 490, {
      width: 300,
      height: 132,
      items: [
        { id: uid(), text: 'Create a mind map', done: false },
        { id: uid(), text: 'Connect two cards', done: false },
        { id: uid(), text: 'Export this board as PNG', done: false },
      ],
    }),
  );

  link(title, intro);
  link(intro, start);
  link(intro, card);
  link(card, tip);
  link(card, checklist);

  const reading = createNode('heading', 64, 48, { text: 'The Feynman loop', width: 380, height: 54 });
  const stepNodes = [
    'Read one section of the material.',
    'Close the material and write everything you remember.',
    'Compare — Hafez scores textual coverage locally and shows what you missed.',
    'Rewrite the weak parts. Repeat until you pass your target.',
  ].map((text, index) => {
    const node = createNode('note', 64 + index * 320, 150, {
      text: `<p><strong>Step ${index + 1}</strong></p><p>${text}</p>`,
      width: 260,
      height: 130,
    });
    return node;
  });
  const methodCanvas: CanvasState = {
    nodes: [reading, ...stepNodes, createNode('important', 64, 340, { label: 'NOTE', text: 'The score measures wording overlap, not understanding. Use it as a mirror, not a grade.', width: 360, height: 140 })],
    connectors: [],
    groups: [],
    viewport: defaultViewport(),
  };
  // Steps are linked to each other only: a link from the page title to step 1
  // produced a cramped elbow right under the heading text.
  let chained = methodCanvas;
  stepNodes.forEach((node, index) => {
    if (index === 0) return;
    chained = connectNodes(chained, stepNodes[index - 1].id, node.id, { route: 'elbow' });
  });

  return {
    id: uid(),
    title: 'Welcome to Hafez',
    tags: ['getting-started'],
    template: 'blank',
    favorite: true,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
    pages: [
      { id: uid(), title: 'Welcome board', blocks: [], canvas },
      {
        id: uid(),
        title: 'Study method',
        blocks: [],
        canvas: chained,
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
