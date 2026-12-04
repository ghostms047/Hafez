import { useMemo, useState } from 'react';
import { Badge, Button, Card, CardHeader, EmptyState, ProgressBar, Segmented } from '../components/ui';
import { Icon } from '../components/Icon';
import { useStore } from '../lib/store';
import { useNav } from '../lib/nav';
import {
  activityGrid,
  countSessions,
  daySeries,
  minutesSince,
  studyStreak,
  subjectMinutes,
  totalMinutes,
} from '../lib/stats';
import { addDays, cn, formatDate, formatDuration, formatMinutes, pluralize, startOfDay } from '../lib/utils';

export const ProgressPage = () => {
  const { data } = useStore();
  const { navigate } = useNav();
  const [range, setRange] = useState<'7' | '30' | '90'>('7');

  const days = Number(range);
  const series = useMemo(() => daySeries(data.sessions, days), [data.sessions, days]);
  const maxMinutes = Math.max(30, ...series.map((day) => day.minutes));
  const totalRangeMinutes = series.reduce((sum, day) => sum + day.minutes, 0);
  const activeDays = series.filter((day) => day.minutes > 0).length;
  const subjects = subjectMinutes(data.sessions, data.subjects);
  const totalSubjectMinutes = subjects.reduce((sum, subject) => sum + subject.minutes, 0);
  const heatmap = useMemo(() => activityGrid(data.sessions, data.tasks, 12), [data.sessions, data.tasks]);
  const completedTasks = data.tasks.filter((task) => task.status === 'completed');
  const overdueTasks = data.tasks.filter(
    (task) => task.status !== 'completed' && task.deadline && new Date(task.deadline) < new Date(),
  );
  const completionRate = data.tasks.length
    ? Math.round((completedTasks.length / data.tasks.length) * 100)
    : 0;
  const bestDay = series.reduce((best, day) => (day.minutes > best.minutes ? day : best), series[0]);
  const thisWeek = minutesSince(data.sessions, startOfDay(addDays(new Date(), -6)));
  const lastWeek = minutesSince(
    data.sessions,
    startOfDay(addDays(new Date(), -13)),
  ) - thisWeek;
  const trend = lastWeek > 0 ? Math.round(((thisWeek - lastWeek) / lastWeek) * 100) : null;

  const linePoints = useMemo(() => {
    if (series.length <= 1) return '';
    const width = 640;
    const height = 120;
    return series
      .map((day, index) => {
        const x = (index / (series.length - 1)) * width;
        const y = height - (day.minutes / maxMinutes) * height;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [maxMinutes, series]);

  const hasData = data.sessions.length > 0;

  return (
    <div className="page progress-page">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">Insight</p>
          <h1 className="page-title">Progress</h1>
          <p className="page-subtitle">
            Feedback from what you actually did — study time, sessions and completed work. No scores, no streak pressure.
          </p>
        </div>
        <div className="page-actions">
          <Segmented
            value={range}
            ariaLabel="Progress range"
            onChange={(next) => setRange(next)}
            options={[
              { value: '7', label: '7 days' },
              { value: '30', label: '30 days' },
              { value: '90', label: '90 days' },
            ]}
          />
          <Button variant="secondary" icon="play" onClick={() => navigate('study')}>
            Start session
          </Button>
        </div>
      </header>

      <div className="kpi-row">
        <Card className="kpi">
          <span className="kpi__icon"><Icon name="clock" size={16} /></span>
          <div className="stat">
            <span className="stat__label">In range</span>
            <span className="stat__value">{formatMinutes(Math.round(totalRangeMinutes))}</span>
            <span className="stat__meta">{activeDays} active {activeDays === 1 ? 'day' : 'days'}</span>
          </div>
        </Card>
        <Card className="kpi">
          <span className="kpi__icon"><Icon name="flame" size={16} /></span>
          <div className="stat">
            <span className="stat__label">Current streak</span>
            <span className="stat__value">{pluralize(studyStreak(data.sessions), 'day')}</span>
            <span className="stat__meta">All-time {formatDuration(Math.round(totalMinutes(data.sessions) * 60))}</span>
          </div>
        </Card>
        <Card className="kpi">
          <span className="kpi__icon"><Icon name="tasks" size={16} /></span>
          <div className="stat">
            <span className="stat__label">Task completion</span>
            <span className="stat__value">{completionRate}%</span>
            <span className="stat__meta">{completedTasks.length} of {data.tasks.length} completed</span>
          </div>
          <ProgressBar value={completionRate / 100} />
        </Card>
        <Card className="kpi">
          <span className="kpi__icon"><Icon name="timer" size={16} /></span>
          <div className="stat">
            <span className="stat__label">This week</span>
            <span className="stat__value">{formatMinutes(Math.round(thisWeek))}</span>
            <span className="stat__meta">
              {trend === null ? 'No data for last week' : `${trend >= 0 ? '+' : ''}${trend}% vs last week`}
            </span>
          </div>
        </Card>
      </div>

      {!hasData ? (
        <Card>
          <EmptyState
            icon="progress"
            title="Your first session will start these charts"
            description="Run a Pomodoro, finish a focus block or complete a Feynman recall — Hafez records the time locally."
            action={
              <Button variant="primary" icon="play" onClick={() => navigate('study')}>
                Start studying
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader
              title={`Study time · last ${days} days`}
              icon="progress"
              subtitle={`Best day: ${bestDay ? `${formatDate(bestDay.date)} · ${formatMinutes(Math.round(bestDay.minutes))}` : '—'}`}
            />
            <div className="chart">
              <div className="chart__bars">
                {series.map((day) => (
                  <div key={day.key} className="chart__bar-slot" title={`${formatDate(day.date)} · ${formatMinutes(Math.round(day.minutes))}`}>
                    <span
                      className={cn('chart__bar', day.minutes > 0 && 'has-value')}
                      style={{ height: `${Math.max(day.minutes > 0 ? 4 : 2, (day.minutes / maxMinutes) * 100)}%` }}
                    />
                    <span className="chart__label">
                      {series.length > 14 ? (day.date.getDate() % 5 === 0 ? day.date.getDate() : '') : day.date.toLocaleDateString(undefined, { weekday: 'narrow' })}
                    </span>
                  </div>
                ))}
              </div>
              {series.length > 2 ? (
                <svg className="chart__line" viewBox="0 0 640 120" preserveAspectRatio="none" aria-hidden="true">
                  <polyline points={linePoints} fill="none" stroke="var(--accent)" strokeWidth="1.5" opacity="0.5" />
                </svg>
              ) : null}
            </div>
            <div className="chart-legend">
              <span className="tiny muted">{formatMinutes(Math.round(totalRangeMinutes))} total</span>
              <span className="tiny muted">Average {formatMinutes(Math.round(totalRangeMinutes / Math.max(1, days)))} / day</span>
            </div>
          </Card>

          <div className="progress-grid">
            <Card>
              <CardHeader title="Subject distribution" icon="book" subtitle="Time recorded per subject" />
              {subjects.length === 0 ? (
                <p className="small muted">Assign a subject to sessions to see the split.</p>
              ) : (
                <ul className="subject-bars">
                  {subjects.map((subject) => (
                    <li key={subject.id}>
                      <div className="row row--between">
                        <span className="row">
                          <span className="subject-dot" style={{ background: subject.color }} />
                          {subject.name}
                        </span>
                        <span className="tiny muted">{formatMinutes(subject.minutes)}</span>
                      </div>
                      <ProgressBar value={subject.minutes / Math.max(1, totalSubjectMinutes)} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader title="Session types" icon="timer" />
              <div className="type-stats">
                {(
                  [
                    { kind: 'pomodoro', label: 'Pomodoro', icon: 'timer' },
                    { kind: 'study', label: 'Focus', icon: 'target' },
                    { kind: 'feynman', label: 'Feynman', icon: 'brain' },
                  ] as const
                ).map((type) => {
                  const count = countSessions(data.sessions, type.kind);
                  const minutes = data.sessions
                    .filter((session) => session.kind === type.kind)
                    .reduce((sum, session) => sum + session.actualSeconds / 60, 0);
                  return (
                    <div key={type.kind} className="type-stat">
                      <span className="type-stat__icon"><Icon name={type.icon} size={16} /></span>
                      <div>
                        <strong>{count}</strong>
                        <span className="tiny muted">{type.label} · {formatMinutes(Math.round(minutes))}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="divider" />
              <div className="row row--between">
                <span className="small muted">Overdue tasks</span>
                <Badge tone={overdueTasks.length ? 'warning' : 'success'}>
                  {overdueTasks.length ? pluralize(overdueTasks.length, 'task') : 'None'}
                </Badge>
              </div>
              <div className="row row--between">
                <span className="small muted">Sessions logged</span>
                <Badge>{data.sessions.length}</Badge>
              </div>
              <div className="row row--between">
                <span className="small muted">Notes written</span>
                <Badge>{data.documents.length}</Badge>
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Activity · last 12 weeks"
              icon="grid"
              subtitle="Each square is a day; darker means more study time or completed tasks."
            />
            <div className="heatmap">
              {heatmap.map((day) => (
                <span
                  key={day.key}
                  className={cn('heatmap__cell', `heatmap__cell--${day.level}`)}
                  title={`${formatDate(day.date)} · ${formatMinutes(day.minutes)}`}
                />
              ))}
            </div>
            <div className="heatmap__legend">
              <span className="tiny muted">Less</span>
              {[0, 1, 2, 3, 4].map((level) => (
                <span key={level} className={cn('heatmap__cell', `heatmap__cell--${level}`)} />
              ))}
              <span className="tiny muted">More</span>
            </div>
          </Card>
        </>
      )}
    </div>
  );
};
