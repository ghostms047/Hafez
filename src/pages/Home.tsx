import { Badge, Button, Card, CardHeader, EmptyState, ProgressBar } from '../components/ui';
import { Icon } from '../components/Icon';
import { TaskRow } from '../components/TaskRow';
import { useStore } from '../lib/store';
import { useNav } from '../lib/nav';
import {
  daySeries,
  dueToday,
  studyStreak,
  subjectMinutes,
  summarizeData,
  todayMinutes,
  weeklyGoalProgress,
  isOverdue,
} from '../lib/stats';
import { dueBucket } from '../lib/task-utils';
import {
  cn,
  formatClock,
  formatDate,
  formatDuration,
  formatMinutes,
  formatShortDate,
  pluralize,
  relativeDay,
} from '../lib/utils';
import { useTick } from '../hooks/useTick';

const greeting = (): string => {
  const hour = new Date().getHours();
  if (hour < 5) return 'Still studying';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

export const HomePage = () => {
  useTick(1000);
  const { data } = useStore();
  const { navigate, openTaskDialog, openNote, openMiniNote } = useNav();
  const stats = summarizeData(data);
  const today = new Date();

  const todayTasks = data.tasks
    .filter((task) => dueToday(task) || isOverdue(task))
    .sort((a, b) => (a.deadline ?? '').localeCompare(b.deadline ?? ''))
    .slice(0, 6);
  const upcoming = data.tasks
    .filter((task) => task.status !== 'completed' && task.deadline && dueBucket(task) !== 'today' && !isOverdue(task))
    .sort((a, b) => (a.deadline ?? '').localeCompare(b.deadline ?? ''))
    .slice(0, 4);
  const recentNotes = [...data.documents]
    .sort((a, b) => new Date(b.lastOpenedAt ?? b.updatedAt).getTime() - new Date(a.lastOpenedAt ?? a.updatedAt).getTime())
    .slice(0, 3);
  const week = daySeries(data.sessions, 7);
  const weekMax = Math.max(25, ...week.map((day) => day.minutes));
  const goal = weeklyGoalProgress(data, 10);
  const subjects = subjectMinutes(data.sessions, data.subjects).slice(0, 3);
  const run = data.pomodoroRun;
  const remaining = run ? (run.pausedAt ? (run.remainingMs ?? 0) : run.endsAt - Date.now()) / 1000 : 0;

  return (
    <div className="page home">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">{today.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1 className="page-title">
            {greeting()}
            {data.settings.profileName ? `, ${data.settings.profileName}` : ''}
          </h1>
          <p className="page-subtitle">
            {stats.tasksPending === 0
              ? 'Your list is clear. A good moment for a focused session or a review of yesterday.'
              : `${pluralize(stats.tasksPending, 'task')} open and ${formatDuration(stats.studyMinutesToday * 60)} studied today.`}
          </p>
        </div>
        <div className="page-actions">
          <Button variant="ghost" icon="note" onClick={() => openNote()}>
            New note
          </Button>
          <Button variant="primary" icon="play" onClick={() => navigate('study')}>
            Start study session
          </Button>
        </div>
      </header>

      <div className="kpi-row">
        <Card className="kpi">
          <span className="kpi__icon"><Icon name="clock" size={16} /></span>
          <div className="stat">
            <span className="stat__label">Study today</span>
            <span className="stat__value">{formatMinutes(Math.round(todayMinutes(data.sessions)))}</span>
            <span className="stat__meta">
              {pluralize(data.sessions.filter((s) => new Date(s.startedAt).toDateString() === today.toDateString()).length, 'session')}
            </span>
          </div>
        </Card>
        <Card className="kpi">
          <span className="kpi__icon"><Icon name="tasks" size={16} /></span>
          <div className="stat">
            <span className="stat__label">Done today</span>
            <span className="stat__value">{stats.tasksDoneToday}</span>
            <span className="stat__meta">{pluralize(stats.tasksPending, 'task')} remaining</span>
          </div>
        </Card>
        <Card className="kpi">
          <span className="kpi__icon"><Icon name="flame" size={16} /></span>
          <div className="stat">
            <span className="stat__label">Study streak</span>
            <span className="stat__value">{pluralize(studyStreak(data.sessions), 'day')}</span>
            <span className="stat__meta">{stats.pomodoros} pomodoros logged</span>
          </div>
        </Card>
        <Card className="kpi">
          <span className="kpi__icon"><Icon name="target" size={16} /></span>
          <div className="stat">
            <span className="stat__label">Weekly goal</span>
            <span className="stat__value">{Math.round(goal * 100)}%</span>
            <span className="stat__meta">{formatMinutes(stats.studyMinutesWeek)} of 10h</span>
          </div>
          <ProgressBar value={goal} label="Weekly study goal" />
        </Card>
      </div>

      <div className="quick-actions">
        <button type="button" className="quick-action" onClick={() => navigate('study')}>
          <span className="quick-action__icon"><Icon name="timer" size={17} /></span>
          <span>
            <strong>Start Pomodoro</strong>
            <small>{data.settings.pomodoro.studyMinutes} min focus block</small>
          </span>
        </button>
        <button type="button" className="quick-action" onClick={() => openTaskDialog(null)}>
          <span className="quick-action__icon"><Icon name="plus" size={17} /></span>
          <span>
            <strong>Create task</strong>
            <small>Deadline, reminder, subtasks</small>
          </span>
        </button>
        <button type="button" className="quick-action" onClick={() => openNote()}>
          <span className="quick-action__icon"><Icon name="note" size={17} /></span>
          <span>
            <strong>Open VSnote</strong>
            <small>{pluralize(data.documents.length, 'document')} in your library</small>
          </span>
        </button>
        <button type="button" className="quick-action" onClick={openMiniNote}>
          <span className="quick-action__icon"><Icon name="pin" size={17} /></span>
          <span>
            <strong>MiniNote</strong>
            <small>Keep a page always visible</small>
          </span>
        </button>
      </div>

      <div className="home-grid">
        <Card className="home-today">
          <CardHeader
            title="Today"
            icon="tasks"
            subtitle="Due today and anything overdue"
            action={
              <Button size="sm" variant="ghost" iconAfter="arrow-right" onClick={() => navigate('tasks')}>
                All tasks
              </Button>
            }
          />
          {todayTasks.length === 0 ? (
            <EmptyState
              compact
              icon="check"
              title="Nothing due today"
              description="Set a deadline on a task, or use the free time for a review session."
              action={
                <Button size="sm" variant="quiet" icon="plus" onClick={() => openTaskDialog(null)}>
                  Add task
                </Button>
              }
            />
          ) : (
            <div className="task-list task-list--home">
              {todayTasks.map((task) => (
                <TaskRow key={task.id} task={task} compact />
              ))}
            </div>
          )}
        </Card>

        <div className="home-side">
          <Card className="focus-card">
            <CardHeader title={run ? 'Focus in progress' : 'Focus'} icon="timer" />
            {run ? (
              <div className="focus-card__body">
                <div className="focus-card__time">{formatClock(remaining)}</div>
                <p className="small muted">
                  {run.phase === 'study' ? `${run.sessionTitle} · cycle ${run.cycle}` : run.phase === 'short-break' ? 'Short break' : 'Long break'}
                </p>
                <Button variant="primary" size="sm" onClick={() => navigate('study')} icon="play">
                  Open timer
                </Button>
              </div>
            ) : (
              <div className="focus-card__body">
                <p className="small muted">
                  {data.settings.pomodoro.studyMinutes} min study · {data.settings.pomodoro.shortBreakMinutes} min break ·{' '}
                  {data.settings.pomodoro.cycles} cycles
                </p>
                <Button variant="primary" size="sm" icon="play" onClick={() => navigate('study')}>
                  Start a session
                </Button>
                <Button variant="ghost" size="sm" icon="brain" onClick={() => navigate('study')}>
                  Feynman recall
                </Button>
              </div>
            )}
          </Card>

          <Card className="week-card">
            <CardHeader
              title="This week"
              icon="progress"
              subtitle={`${formatMinutes(stats.studyMinutesWeek)} studied`}
              action={
                <Button size="sm" variant="ghost" onClick={() => navigate('progress')}>
                  Details
                </Button>
              }
            />
            <div className="mini-bars" role="img" aria-label="Study time for the last seven days">
              {week.map((day) => (
                <div className="mini-bars__col" key={day.key} title={`${formatDate(day.date)} · ${formatMinutes(Math.round(day.minutes))}`}>
                  <div className="mini-bars__track">
                    <span
                      className={cn('mini-bars__fill', day.key === week[week.length - 1].key && 'is-today')}
                      style={{ height: `${Math.max(day.minutes > 0 ? 6 : 2, (day.minutes / weekMax) * 100)}%` }}
                    />
                  </div>
                  <span className="mini-bars__label">{day.date.toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
                </div>
              ))}
            </div>
            {subjects.length > 0 ? (
              <div className="subject-summary">
                {subjects.map((subject) => (
                  <span key={subject.id} className="subject-pill">
                    <span className="subject-dot" style={{ background: subject.color }} />
                    {subject.name}
                    <span className="faint">{formatMinutes(subject.minutes)}</span>
                  </span>
                ))}
              </div>
            ) : null}
          </Card>
        </div>
      </div>

      <div className="home-bottom">
        <Card>
          <CardHeader
            title="Upcoming"
            icon="calendar"
            action={
              <Button size="sm" variant="ghost" onClick={() => navigate('calendar')}>
                Calendar
              </Button>
            }
          />
          {upcoming.length === 0 ? (
            <EmptyState compact icon="calendar" title="No scheduled work yet" description="Tasks with a deadline appear here." />
          ) : (
            <ul className="agenda-list">
              {upcoming.map((task) => (
                <li key={task.id}>
                  <span className="agenda-list__date">
                    <strong>{new Date(task.deadline as string).getDate()}</strong>
                    {new Date(task.deadline as string).toLocaleDateString(undefined, { month: 'short' })}
                  </span>
                  <span className="agenda-list__body">
                    <span className="truncate">{task.title}</span>
                    <span className="tiny muted">
                      {relativeDay(task.deadline as string)} · {data.subjects.find((s) => s.id === task.subjectId)?.name ?? 'No subject'}
                    </span>
                  </span>
                  <Badge tone={task.priority === 'urgent' ? 'danger' : task.priority === 'high' ? 'warning' : 'neutral'}>
                    {task.priority}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Recent notes"
            icon="note"
            action={
              <Button size="sm" variant="ghost" icon="plus" onClick={() => openNote()}>
                New
              </Button>
            }
          />
          {recentNotes.length === 0 ? (
            <EmptyState compact icon="note" title="No notes yet" description="VSnote is where your study material lives." />
          ) : (
            <div className="note-previews">
              {recentNotes.map((note) => (
                <button key={note.id} type="button" className="note-preview" onClick={() => openNote(note.id)}>
                  <span className="note-preview__icon"><Icon name="note" size={16} /></span>
                  <span className="note-preview__body">
                    <strong className="truncate">{note.title}</strong>
                    <small>
                      {pluralize(note.pages.length, 'page')} · edited {formatShortDate(note.updatedAt)}
                    </small>
                  </span>
                  <Icon name="chevron-right" size={15} />
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
