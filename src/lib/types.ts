/**
 * Hafez — shared data model.
 * Everything here is local-only data. No network types, no server types.
 */

export type Theme = 'light' | 'dark' | 'system';
export type AccentName = 'sage' | 'slate' | 'clay';

export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'todo' | 'in-progress' | 'completed';
export type RecurrenceFreq = 'none' | 'daily' | 'weekly' | 'monthly';

export interface Subject {
  id: string;
  name: string;
  color: string;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  subjectId?: string;
  category: string;
  priority: Priority;
  status: TaskStatus;
  /** ISO date-time */
  deadline?: string;
  /** ISO date-time */
  startDate?: string;
  estimatedMinutes?: number;
  subtasks: Subtask[];
  recurrence: RecurrenceFreq;
  tags: string[];
  notes: string;
  attachmentIds: string[];
  /** ISO date-time of the reminder, if any */
  reminderAt?: string;
  reminderSound: boolean;
  reminderFiredAt?: string;
  /** Link to the study session that was launched from this task */
  sessionId?: string;
  order: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export type BlockType =
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'paragraph'
  | 'bullet'
  | 'numbered'
  | 'checklist'
  | 'quote'
  | 'callout'
  | 'code'
  | 'math'
  | 'divider'
  | 'table'
  | 'image';

export interface BlockStyle {
  align?: 'left' | 'center' | 'right' | 'justify';
  color?: string;
  highlight?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
  letterSpacing?: number;
}

export interface Block {
  id: string;
  type: BlockType;
  /** HTML for rich text blocks, plain text for code/math */
  text: string;
  checked?: boolean;
  style?: BlockStyle;
  table?: { rows: string[][]; header: boolean };
  image?: { attachmentId?: string; src?: string; alt: string; width: number };
}

/* ------------------------------------------------------------------
   VSnote — visual canvas model
   A page is an infinite board, not a paper page. Nodes are free-positioned
   objects; connectors link them and follow them when they move.
   ------------------------------------------------------------------ */

export type CanvasNodeKind =
  | 'text'
  | 'heading'
  | 'note'
  | 'definition'
  | 'important'
  | 'example'
  | 'question'
  | 'formula'
  | 'checklist'
  | 'image'
  | 'shape';

export type ShapeKind = 'rectangle' | 'rounded' | 'ellipse' | 'diamond' | 'triangle';

export interface CanvasNodeStyle {
  fill?: string;
  border?: string;
  color?: string;
  fontSize?: number;
  fontWeight?: number;
  fontFamily?: string;
  align?: 'left' | 'center' | 'right';
  radius?: number;
  dashed?: boolean;
  shape?: ShapeKind;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface CanvasImageCrop {
  /** picture scale inside the card, 1 = the whole picture fits */
  zoom: number;
  /** pan offsets in percent of the card */
  x: number;
  y: number;
}

export interface CanvasImage {
  attachmentId?: string;
  alt: string;
  /** rotation of the picture inside the card, in degrees */
  rotation?: number;
  /** framing of the picture inside the card */
  crop?: CanvasImageCrop;
  /** resize the card proportionally (defaults to on) */
  lockAspect?: boolean;
}

export interface CanvasNode {
  id: string;
  kind: CanvasNodeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  /** rich text (HTML) for text-bearing nodes */
  text: string;
  /** small uppercase eyebrow, e.g. DEFINITION */
  label?: string;
  style?: CanvasNodeStyle;
  image?: CanvasImage;
  items?: ChecklistItem[];
  locked?: boolean;
  groupId?: string;
  /** stacking order, higher is in front */
  z: number;
}

export interface ConnectorEnd {
  /** attached node — when set the endpoint follows the node */
  nodeId?: string;
  /** free endpoint in canvas coordinates (only when nodeId is absent) */
  x?: number;
  y?: number;
}

export type ConnectorRoute = 'straight' | 'curved' | 'elbow';

export interface CanvasConnector {
  id: string;
  from: ConnectorEnd;
  to: ConnectorEnd;
  route: ConnectorRoute;
  arrow: 'none' | 'end' | 'both';
  label?: string;
  dashed?: boolean;
  /** 'accent' | 'muted' | a colour value */
  color?: string;
}

export interface CanvasGroup {
  id: string;
  name: string;
}

export interface CanvasViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface CanvasState {
  nodes: CanvasNode[];
  connectors: CanvasConnector[];
  groups: CanvasGroup[];
  viewport: CanvasViewport;
}

export interface NotePage {
  id: string;
  title: string;
  /** legacy block content — new pages are canvas based */
  blocks: Block[];
  /** the visual board for this page */
  canvas?: CanvasState;
}

export interface StudyDocument {
  id: string;
  title: string;
  subjectId?: string;
  tags: string[];
  pages: NotePage[];
  template: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt?: string;
}

export type SessionKind = 'study' | 'pomodoro' | 'feynman';

export interface StudySession {
  id: string;
  kind: SessionKind;
  title: string;
  subjectId?: string;
  taskId?: string;
  startedAt: string;
  endedAt?: string;
  plannedMinutes: number;
  actualSeconds: number;
  completed: boolean;
  interrupted?: boolean;
  notes?: string;
}

export interface PomodoroConfig {
  studyMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cycles: number;
  /** start the next phase automatically */
  autoStart: boolean;
  sound: boolean;
  notifications: boolean;
  sessionName: string;
  subjectId?: string;
}

export type PomodoroPhase = 'study' | 'short-break' | 'long-break';

export interface PomodoroRun {
  id: string;
  phase: PomodoroPhase;
  cycle: number;
  durationMs: number;
  startedAt: number;
  endsAt: number;
  pausedAt?: number;
  remainingMs?: number;
  /** true when the user skipped the running phase (no session is credited) */
  skipped?: boolean;
  completedStudyMs: number;
  cycleLog: { phase: PomodoroPhase; minutes: number; endedAt: number }[];
  config: PomodoroConfig;
  sessionTitle: string;
  subjectId?: string;
  /** number of study cycles to run; 0 = unlimited until stopped */
  targetCycles: number;
}

export type CalendarEventType = 'exam' | 'event' | 'study-plan' | 'reminder';

export interface CalendarEvent {
  id: string;
  title: string;
  type: CalendarEventType;
  /** ISO date-time */
  start: string;
  /** ISO date-time */
  end?: string;
  allDay: boolean;
  subjectId?: string;
  notes: string;
  createdAt: string;
}

export interface FileItem {
  id: string;
  name: string;
  mime: string;
  size: number;
  folder: string;
  tags: string[];
  createdAt: string;
  /** true when this record is a reference (e.g. an export or an attachment hub) */
  kind: 'attachment' | 'export';
}

export interface MiniSettings {
  opacity: number;
  zoom: number;
  pinned: boolean;
  locked: boolean;
  alwaysOnTop: boolean;
  autoScroll: boolean;
  autoScrollSpeed: number;
  documentId?: string;
  pageId?: string;
  fontScale: number;
}

export interface FeynmanAttempt {
  at: string;
  score: number;
  text: string;
  durationSeconds: number;
}

export interface FeynmanResult {
  score: number;
  similarity: number;
  coverage: number;
  keywordCoverage: number;
  bigramDice: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  sentenceScores: { text: string; score: number }[];
  note: string;
}

export interface FeynmanSession {
  id: string;
  title: string;
  sourceTitle: string;
  sourceText: string;
  /** full material and section split, kept so a session survives a restart */
  material?: string;
  sections?: { title: string; text: string }[];
  sectionIndex?: number;
  studyMinutes: number;
  target: number;
  phase: 'study' | 'recall' | 'result';
  startedAt: string;
  studyEndsAt: string;
  recallStartedAt?: string;
  draft: string;
  attempts: FeynmanAttempt[];
  result?: FeynmanResult;
  subjectId?: string;
}

export interface Settings {
  theme: Theme;
  accent: AccentName;
  uiScale: number;
  reduceMotion: boolean;
  sidebarCollapsed: boolean;
  profileName: string;
  pomodoro: PomodoroConfig;
  mini: MiniSettings;
  notificationsEnabled: boolean;
  miniShortcut: string;
  lastBackupAt?: string;
  onboardingDone: boolean;
}

export interface AppData {
  tasks: Task[];
  subjects: Subject[];
  documents: StudyDocument[];
  sessions: StudySession[];
  events: CalendarEvent[];
  files: FileItem[];
  settings: Settings;
  pomodoroRun: PomodoroRun | null;
  feynman: FeynmanSession | null;
  version: number;
}

export type Route =
  | 'home'
  | 'study'
  | 'tasks'
  | 'vsnote'
  | 'calendar'
  | 'progress'
  | 'files'
  | 'settings';
