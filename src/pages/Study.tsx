import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Field,
  ProgressBar,
  Ring,
  Segmented,
  Select,
  Switch,
  TextInput,
} from '../components/ui';
import { Icon } from '../components/Icon';
import { FeynmanMode } from '../components/FeynmanMode';
import { useStore } from '../lib/store';
import { useNav } from '../lib/nav';
import { useTick } from '../hooks/useTick';
import { playChime } from '../lib/audio';
import { notifySystem } from '../lib/desktop';
import type { PomodoroRun, StudySession, Task } from '../lib/types';
import {
  cn,
  formatClock,
  formatDate,
  formatMinutes,
  formatTime,
  pluralize,
  uid,
} from '../lib/utils';

type Tab = 'pomodoro' | 'focus' | 'feynman' | 'history';

const PRESETS = [
  { label: 'Classic 25/5', study: 25, short: 5, long: 15, cycles: 3 },
  { label: 'Deep 50/10', study: 50, short: 10, long: 25, cycles: 2 },
  { label: 'Sprint 15/3', study: 15, short: 3, long: 10, cycles: 4 },
];

const phaseLabel = (phase: PomodoroRun['phase']): string =>
  phase === 'study' ? 'Study' : phase === 'short-break' ? 'Short break' : 'Long break';

export const StudyPage = ({ initialTask }: { initialTask: Task | null }) => {
  const { data, updateSettings, setPomodoroRun, updatePomodoroRun, addSession } = useStore();
  const { navigate } = useNav();
  const [tab, setTab] = useState<Tab>(initialTask ? 'focus' : 'pomodoro');
  const config = data.settings.pomodoro;
  const run = data.pomodoroRun;

  useEffect(() => {
    if (initialTask) setTab('focus');
  }, [initialTask]);

  const patchConfig = (patch: Partial<typeof config>) =>
    updateSettings({ pomodoro: { ...config, ...patch } });

  const startPomodoro = () => {
    const now = Date.now();
    const durationMs = Math.max(1, config.studyMinutes) * 60000;
    setPomodoroRun({
      id: uid(),
      phase: 'study',
      cycle: 1,
      durationMs,
      startedAt: now,
      endsAt: now + durationMs,
      completedStudyMs: 0,
      cycleLog: [],
      config: { ...config },
      sessionTitle: config.sessionName.trim() || 'Study session',
      subjectId: config.subjectId,
      targetCycles: config.cycles,
    });
    if (config.sound) playChime('start');
    void notifySystem('Pomodoro started', `${config.sessionName || 'Study session'} — ${config.studyMinutes} minutes.`);
  };

  return (
    <div className="page study-page">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">Focus</p>
          <h1 className="page-title">Study</h1>
          <p className="page-subtitle">
            Structured focus blocks, a distraction-free session and active recall — all recorded in your progress.
          </p>
        </div>
        <div className="page-actions">
          {run ? <Badge tone="accent" dot>{phaseLabel(run.phase)} in progress</Badge> : null}
        </div>
      </header>

      <Segmented
        value={tab}
        ariaLabel="Study mode"
        onChange={(next) => setTab(next)}
        options={[
          { value: 'pomodoro', label: 'Pomodoro' },
          { value: 'focus', label: 'Focus session' },
          { value: 'feynman', label: 'Feynman' },
          { value: 'history', label: 'History' },
        ]}
      />

      {tab === 'pomodoro' ? (
        run ? (
          <PomodoroRunner
            run={run}
            onPause={() => {
              const now = Date.now();
              updatePomodoroRun({ pausedAt: now, remainingMs: Math.max(0, run.endsAt - now) });
            }}
            onResume={() => {
              const remaining = run.remainingMs ?? 0;
              updatePomodoroRun({ pausedAt: undefined, remainingMs: undefined, endsAt: Date.now() + remaining });
            }}
            onSkip={() => updatePomodoroRun({ skipped: true, endsAt: Date.now(), pausedAt: undefined })}
            onStop={() => {
              if (run.phase === 'study') {
                const elapsed = Math.round(run.durationMs / 1000) - Math.round(Math.max(0, run.endsAt - Date.now()) / 1000);
                if (elapsed > 30) {
                  addSession({
                    kind: 'pomodoro',
                    title: run.sessionTitle,
                    subjectId: run.subjectId,
                    startedAt: new Date(run.startedAt).toISOString(),
                    endedAt: new Date().toISOString(),
                    plannedMinutes: Math.round(run.durationMs / 60000),
                    actualSeconds: elapsed,
                    completed: false,
                    interrupted: true,
                  });
                }
              }
              setPomodoroRun(null);
            }}
          />
        ) : (
          <div className="study-grid">
            <Card>
              <CardHeader
                title="Pomodoro settings"
                icon="timer"
                subtitle="Saved automatically and used for every new session"
              />
              <div className="preset-row">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="preset"
                    onClick={() =>
                      patchConfig({
                        studyMinutes: preset.study,
                        shortBreakMinutes: preset.short,
                        longBreakMinutes: preset.long,
                        cycles: preset.cycles,
                      })
                    }
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="form-grid form-grid--2">
                <Field label="Study (minutes)">
                  <TextInput
                    type="number"
                    min={1}
                    max={240}
                    value={config.studyMinutes}
                    onChange={(event) => patchConfig({ studyMinutes: Number(event.target.value) })}
                  />
                </Field>
                <Field label="Short break (minutes)">
                  <TextInput
                    type="number"
                    min={1}
                    max={60}
                    value={config.shortBreakMinutes}
                    onChange={(event) => patchConfig({ shortBreakMinutes: Number(event.target.value) })}
                  />
                </Field>
                <Field label="Long break (minutes)">
                  <TextInput
                    type="number"
                    min={1}
                    max={90}
                    value={config.longBreakMinutes}
                    onChange={(event) => patchConfig({ longBreakMinutes: Number(event.target.value) })}
                  />
                </Field>
                <Field label="Cycles before long break">
                  <TextInput
                    type="number"
                    min={1}
                    max={12}
                    value={config.cycles}
                    onChange={(event) => patchConfig({ cycles: Number(event.target.value) })}
                  />
                </Field>
              </div>
              <div className="form-grid form-grid--2">
                <Field label="Session name">
                  <TextInput
                    value={config.sessionName}
                    placeholder="e.g. Calculus revision"
                    onChange={(event) => patchConfig({ sessionName: event.target.value })}
                  />
                </Field>
                <Field label="Subject">
                  <Select
                    value={config.subjectId ?? ''}
                    onChange={(event) => patchConfig({ subjectId: event.target.value || undefined })}
                  >
                    <option value="">No subject</option>
                    {data.subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="settings-rows">
                <Switch
                  checked={config.autoStart}
                  onChange={(value) => patchConfig({ autoStart: value })}
                  label="Start the next phase automatically"
                  description="Otherwise each break or block waits for you"
                />
                <Switch
                  checked={config.sound}
                  onChange={(value) => patchConfig({ sound: value })}
                  label="Play a sound at phase changes"
                />
                <Switch
                  checked={config.notifications}
                  onChange={(value) => patchConfig({ notifications: value })}
                  label="Send system notifications"
                />
              </div>
            </Card>

            <Card className="plan-card">
              <CardHeader title="Session plan" icon="list" subtitle={`${config.cycles} study cycles`} />
              <ol className="plan-list">
                {Array.from({ length: config.cycles }).map((_, index) => (
                  <li key={index}>
                    <span className="plan-list__index">{index + 1}</span>
                    <span>{config.studyMinutes} min study</span>
                    <span className="faint tiny">
                      {index === config.cycles - 1
                        ? `${config.longBreakMinutes} min long break`
                        : `${config.shortBreakMinutes} min break`}
                    </span>
                  </li>
                ))}
              </ol>
              <div className="plan-total">
                <span className="muted small">Total focus time</span>
                <strong>{formatMinutes(config.studyMinutes * config.cycles)}</strong>
              </div>
              <Button variant="primary" size="lg" icon="play" block onClick={startPomodoro}>
                Start Pomodoro
              </Button>
              <p className="tiny muted center">
                You can leave this screen — the timer keeps running in the background.
              </p>
            </Card>
          </div>
        )
      ) : null}

      {tab === 'focus' ? (
        <FocusSetup initialTask={initialTask} onNavigateTasks={() => navigate('tasks')} />
      ) : null}

      {tab === 'feynman' ? <FeynmanMode /> : null}

      {tab === 'history' ? <SessionHistory /> : null}
    </div>
  );
};

/* ------------------------------------------------------------------ runner */

const PomodoroRunner = ({
  run,
  onPause,
  onResume,
  onSkip,
  onStop,
}: {
  run: PomodoroRun;
  onPause: () => void;
  onResume: () => void;
  onSkip: () => void;
  onStop: () => void;
}) => {
  useTick(1000);
  const { data } = useStore();
  const [confirmStop, setConfirmStop] = useState(false);
  const remainingMs = run.pausedAt ? (run.remainingMs ?? 0) : Math.max(0, run.endsAt - Date.now());
  const elapsed = run.durationMs - remainingMs;
  const progress = Math.min(1, elapsed / Math.max(1, run.durationMs));
  const isStudy = run.phase === 'study';
  const subject = data.subjects.find((item) => item.id === run.subjectId);
  const totalPlanned = run.targetCycles * run.config.studyMinutes * 60000;
  const overall = Math.min(1, run.completedStudyMs / Math.max(1, totalPlanned));

  return (
    <div className="study-grid study-grid--run">
      <Card className={cn('timer-card', !isStudy && 'timer-card--break')}>
        <div className="timer-card__head">
          <Badge tone={isStudy ? 'accent' : 'info'} dot>
            {phaseLabel(run.phase)}
          </Badge>
          <span className="small muted">
            Cycle {run.cycle}
            {run.targetCycles > 0 ? ` of ${run.targetCycles}` : ''}
          </span>
        </div>
        <Ring
          progress={progress}
          seconds={remainingMs / 1000}
          label={run.sessionTitle}
          size={248}
          tone={isStudy ? 'accent' : 'break'}
        />
        <div className="timer-card__meta">
          <span>{subject?.name ?? 'No subject'}</span>
          {run.pausedAt ? <span className="badge badge--warning">Paused</span> : null}
        </div>
        <div className="timer-controls">
          {run.pausedAt ? (
            <Button variant="primary" icon="play" onClick={onResume}>
              {isStudy ? 'Resume study' : 'Start next block'}
            </Button>
          ) : (
            <Button variant="secondary" icon="pause" onClick={onPause}>
              Pause
            </Button>
          )}
          <Button variant="ghost" icon="skip" onClick={onSkip}>
            Skip phase
          </Button>
          <Button variant="ghost" icon="stop" onClick={() => setConfirmStop(true)}>
            End session
          </Button>
        </div>
        <div className="overall-progress">
          <div className="row row--between">
            <span className="tiny muted">Session progress</span>
            <span className="tiny muted">{formatMinutes(Math.round(run.completedStudyMs / 60000))} focused</span>
          </div>
          <ProgressBar value={overall} />
        </div>
      </Card>

      <div className="stack">
        <Card>
          <CardHeader title="Phases" icon="list" />
          <ol className="phase-list">
            {Array.from({ length: run.targetCycles }).map((_, index) => {
              const done = index < run.cycle - 1 || (index === run.cycle - 1 && !isStudy);
              const current = index === run.cycle - 1 && isStudy;
              return (
                <li key={index} className={cn(done && 'is-done', current && 'is-current')}>
                  <span className="phase-list__marker">
                    {done ? <Icon name="check" size={12} /> : index + 1}
                  </span>
                  <span>Study {index + 1}</span>
                  <span className="faint tiny">
                    {index === run.targetCycles - 1 ? 'long break' : 'break'} after
                  </span>
                </li>
              );
            })}
          </ol>
        </Card>
        {!isStudy ? (
          <Card className="break-card">
            <CardHeader title="Break" icon="coffee" />
            <p className="small">
              Use this time normally — stand up, drink water, look away from the screen. Hafez will not block
              other applications.
            </p>
            <p className="tiny muted">
              Next: {run.sessionTitle} · {formatMinutes(run.config.studyMinutes)} study
            </p>
          </Card>
        ) : (
          <Card>
            <CardHeader title="Focus notes" icon="book" />
            <ul className="focus-tips">
              <li>Write down distractions instead of following them.</li>
              <li>Keep the task you are working on visible — or pin a note with MiniNote.</li>
              <li>One block, one outcome.</li>
            </ul>
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={confirmStop}
        title="End this Pomodoro session?"
        message="The current block will be saved as an interrupted session. Nothing is lost."
        confirmLabel="End session"
        danger
        onCancel={() => setConfirmStop(false)}
        onConfirm={() => {
          setConfirmStop(false);
          onStop();
        }}
      />
    </div>
  );
};

/* ------------------------------------------------------------------- focus */

const FocusSetup = ({
  initialTask,
  onNavigateTasks,
}: {
  initialTask: Task | null;
  onNavigateTasks: () => void;
}) => {
  const { data, addSession, updateTask } = useStore();
  const [taskId, setTaskId] = useState(initialTask?.id ?? '');
  const [subjectId, setSubjectId] = useState(initialTask?.subjectId ?? '');
  const [minutes, setMinutes] = useState(initialTask?.estimatedMinutes ?? 45);
  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [active, setActive] = useState<{ endsAt: number; seconds: number; startedAt: number } | null>(null);
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const [pausedRemaining, setPausedRemaining] = useState<number | null>(null);
  const [completeTask, setCompleteTask] = useState(false);

  const task = data.tasks.find((item) => item.id === taskId);
  const chosenTitle = title.trim() || task?.title || 'Focus session';

  const finish = (completed: boolean, seconds: number) => {
    const planned = minutes;
    addSession({
      kind: 'study',
      title: chosenTitle,
      subjectId: subjectId || undefined,
      taskId: taskId || undefined,
      startedAt: new Date(Date.now() - seconds * 1000).toISOString(),
      endedAt: new Date().toISOString(),
      plannedMinutes: planned,
      actualSeconds: seconds,
      completed,
      interrupted: !completed,
    });
    if (completed) {
      playChime('end');
      void notifySystem('Focus session complete', `${chosenTitle} — ${formatMinutes(Math.round(seconds / 60))}.`);
      if (completeTask && taskId) updateTask(taskId, { status: 'completed' });
    }
    setActive(null);
    setPausedAt(null);
    setPausedRemaining(null);
  };

  if (active) {
    return (
      <FocusOverlay
        title={chosenTitle}
        subject={data.subjects.find((item) => item.id === subjectId)?.name}
        endsAt={pausedAt ? null : active.endsAt}
        remaining={pausedAt ? pausedRemaining ?? 0 : undefined}
        totalSeconds={active.seconds}
        paused={pausedAt !== null}
        task={task}
        completeTask={completeTask}
        onToggleCompleteTask={() => setCompleteTask((value) => !value)}
        onPause={() => {
          const remaining = active.endsAt - Date.now();
          setPausedAt(Date.now());
          setPausedRemaining(remaining);
        }}
        onResume={() => {
          const remaining = pausedRemaining ?? 0;
          setActive({ endsAt: Date.now() + remaining, seconds: active.seconds, startedAt: active.startedAt });
          setPausedAt(null);
          setPausedRemaining(null);
        }}
        onFinish={finish}
      />
    );
  }

  return (
    <div className="study-grid">
      <Card>
        <CardHeader title="Start a focus session" icon="target" subtitle="A fullscreen timer with nothing else on screen" />
        <div className="form-grid form-grid--2">
          <Field label="What are you working on?">
            <TextInput
              value={title}
              placeholder="e.g. Chapter 4 problem set"
              onChange={(event) => setTitle(event.target.value)}
            />
          </Field>
          <Field label="Linked task" hint="Optional — links the session to a task">
            <Select
              value={taskId}
              onChange={(event) => {
                setTaskId(event.target.value);
                const selected = data.tasks.find((item) => item.id === event.target.value);
                if (selected) {
                  if (!title) setTitle(selected.title);
                  if (selected.subjectId) setSubjectId(selected.subjectId);
                  if (selected.estimatedMinutes) setMinutes(selected.estimatedMinutes);
                }
              }}
            >
              <option value="">No task</option>
              {data.tasks
                .filter((item) => item.status !== 'completed')
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Subject">
            <Select value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
              <option value="">No subject</option>
              {data.subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Duration (minutes)">
            <TextInput
              type="number"
              min={5}
              max={300}
              step={5}
              value={minutes}
              onChange={(event) => setMinutes(Math.max(5, Number(event.target.value)))}
            />
          </Field>
        </div>
        <div className="duration-presets">
          {[20, 25, 45, 60, 90].map((value) => (
            <button
              key={value}
              type="button"
              className={cn('preset', minutes === value && 'is-active')}
              onClick={() => setMinutes(value)}
            >
              {value} min
            </button>
          ))}
        </div>
        <div className="row row--between">
          <span className="tiny muted">Fullscreen focus mode · safe exit always available</span>
          <Button
            variant="primary"
            size="lg"
            icon="play"
            onClick={() =>
              setActive({ endsAt: Date.now() + minutes * 60000, seconds: minutes * 60, startedAt: Date.now() })
            }
          >
            Start focus session
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader title="How focus mode works" icon="shield" />
        <ul className="focus-tips">
          <li>Entering focus hides navigation and fills the window with the timer.</li>
          <li>Esc asks before leaving — the session is never locked without an exit.</li>
          <li>Hafez never changes Windows settings and never blocks other applications.</li>
          <li>Ending early still records the time you actually studied.</li>
        </ul>
        <div className="divider" />
        <div className="row row--between">
          <span className="small muted">Tasks waiting for a session</span>
          <Button size="sm" variant="ghost" onClick={onNavigateTasks}>
            Open tasks
          </Button>
        </div>
      </Card>
    </div>
  );
};

const FocusOverlay = ({
  title,
  subject,
  endsAt,
  remaining,
  totalSeconds,
  paused,
  task,
  completeTask,
  onToggleCompleteTask,
  onPause,
  onResume,
  onFinish,
}: {
  title: string;
  subject?: string;
  endsAt: number | null;
  remaining?: number;
  totalSeconds: number;
  paused: boolean;
  task?: Task;
  completeTask: boolean;
  onToggleCompleteTask: () => void;
  onPause: () => void;
  onResume: () => void;
  onFinish: (completed: boolean, seconds: number) => void;
}) => {
  useTick(500);
  const [confirmExit, setConfirmExit] = useState(false);
  const elapsedRef = useRef(0);
  const secondsLeft = paused ? remaining ?? 0 : Math.max(0, ((endsAt ?? 0) - Date.now()) / 1000);
  elapsedRef.current = totalSeconds - secondsLeft;
  const progress = Math.min(1, elapsedRef.current / Math.max(1, totalSeconds));

  useEffect(() => {
    void document.documentElement.requestFullscreen?.().catch(() => undefined);
    return () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    if (!paused && !endsAt) return;
    if (!paused && secondsLeft <= 0) onFinish(true, totalSeconds);
  }, [endsAt, onFinish, paused, secondsLeft, totalSeconds]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setConfirmExit(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="focus-overlay" role="dialog" aria-modal="true" aria-label="Focus session">
      <div className="focus-overlay__top">
        <span className="focus-overlay__brand">
          <Icon name="target" size={16} /> Focus mode
        </span>
        <span className="focus-overlay__subject">{subject ?? 'No subject'}</span>
      </div>
      <div className="focus-overlay__center">
        <p className="focus-overlay__label">Now studying</p>
        <h2 className="focus-overlay__title">{title}</h2>
        <div className="focus-overlay__clock">{formatClock(secondsLeft)}</div>
        <div className="focus-overlay__progress">
          <ProgressBar value={progress} />
        </div>
        {task ? (
          <div className="focus-overlay__task">
            <Icon name="tasks" size={14} />
            <span>{task.title}</span>
            <label className="inline-check">
              <input type="checkbox" checked={completeTask} onChange={onToggleCompleteTask} />
              Mark done when finished
            </label>
          </div>
        ) : null}
        <div className="focus-overlay__controls">
          {paused ? (
            <Button variant="primary" icon="play" onClick={onResume}>
              Resume
            </Button>
          ) : (
            <Button variant="secondary" icon="pause" onClick={onPause}>
              Pause
            </Button>
          )}
          <Button variant="ghost" icon="close" onClick={() => setConfirmExit(true)}>
            End session
          </Button>
        </div>
      </div>
      <p className="focus-overlay__hint">Press Esc to leave · your time is recorded either way</p>

      <ConfirmDialog
        open={confirmExit}
        title="Leave focus mode?"
        message={`You have been focused for ${formatMinutes(Math.round(elapsedRef.current / 60))}. Ending now saves this as an interrupted session.`}
        confirmLabel="Save and leave"
        cancelLabel="Keep focusing"
        danger
        onCancel={() => setConfirmExit(false)}
        onConfirm={() => {
          setConfirmExit(false);
          onFinish(false, Math.round(elapsedRef.current));
        }}
      />
    </div>
  );
};

/* ----------------------------------------------------------------- history */

const SessionHistory = () => {
  const { data } = useStore();
  const [kind, setKind] = useState<'all' | StudySession['kind']>('all');
  const sessions = useMemo(
    () =>
      [...data.sessions]
        .filter((session) => kind === 'all' || session.kind === kind)
        .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()),
    [data.sessions, kind],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, StudySession[]>();
    sessions.forEach((session) => {
      const key = new Date(session.startedAt).toDateString();
      const list = map.get(key) ?? [];
      list.push(session);
      map.set(key, list);
    });
    return [...map.entries()];
  }, [sessions]);

  return (
    <Card>
      <CardHeader
        title="Session history"
        icon="clock"
        subtitle={`${pluralize(sessions.length, 'session')} recorded locally`}
        action={
          <Select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
            <option value="all">All kinds</option>
            <option value="pomodoro">Pomodoro</option>
            <option value="study">Focus</option>
            <option value="feynman">Feynman</option>
          </Select>
        }
      />
      {sessions.length === 0 ? (
        <EmptyState
          icon="timer"
          title="No sessions yet"
          description="Start a Pomodoro or a focus session and it will appear here with the time you studied."
        />
      ) : (
        <div className="history">
          {grouped.map(([day, items]) => (
            <section key={day} className="history__day">
              <header className="history__head">
                <span>{formatDate(day)}</span>
                <span className="faint tiny">
                  {formatMinutes(Math.round(items.reduce((sum, item) => sum + item.actualSeconds, 0) / 60))}
                </span>
              </header>
              {items.map((session) => (
                <div className="history__row" key={session.id}>
                  <span className={cn('history__kind', `history__kind--${session.kind}`)}>
                    {session.kind === 'pomodoro' ? 'Pomodoro' : session.kind === 'feynman' ? 'Feynman' : 'Focus'}
                  </span>
                  <span className="grow truncate">{session.title}</span>
                  {session.subjectId ? (
                    <span className="tiny muted">
                      {data.subjects.find((subject) => subject.id === session.subjectId)?.name}
                    </span>
                  ) : null}
                  <span className="tiny faint">{formatTime(session.startedAt)}</span>
                  <span className="history__duration">{formatMinutes(Math.round(session.actualSeconds / 60))}</span>
                  {session.interrupted ? <Badge tone="warning">interrupted</Badge> : null}
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </Card>
  );
};
