import type { AppData, StudySession, Task } from './types';
import { addDays, dateKey, startOfDay } from './utils';

export interface DayStats {
  key: string;
  date: Date;
  minutes: number;
  sessions: number;
  completedTasks: number;
}

export const sessionMinutes = (session: StudySession): number =>
  Math.round(session.actualSeconds / 60);

export const todaySessions = (sessions: StudySession[]): StudySession[] => {
  const today = startOfDay(new Date()).getTime();
  return sessions.filter((session) => startOfDay(session.startedAt).getTime() === today);
};

export const todayMinutes = (sessions: StudySession[]): number =>
  todaySessions(sessions).reduce((total, session) => total + session.actualSeconds / 60, 0);

export const totalMinutes = (sessions: StudySession[]): number =>
  sessions.reduce((total, session) => total + session.actualSeconds / 60, 0);

export const minutesSince = (sessions: StudySession[], since: Date): number =>
  sessions
    .filter((session) => new Date(session.startedAt) >= since)
    .reduce((total, session) => total + session.actualSeconds / 60, 0);

export const completedTasksToday = (tasks: Task[]): number => {
  const today = startOfDay(new Date()).getTime();
  return tasks.filter(
    (task) => task.completedAt && startOfDay(task.completedAt).getTime() === today,
  ).length;
};

export const pendingTasks = (tasks: Task[]): Task[] =>
  tasks.filter((task) => task.status !== 'completed');

export const isOverdue = (task: Task): boolean =>
  task.status !== 'completed' &&
  Boolean(task.deadline) &&
  new Date(task.deadline as string).getTime() < Date.now();

export const dueToday = (task: Task): boolean => {
  if (!task.deadline || task.status === 'completed') return false;
  return dateKey(task.deadline) === dateKey(new Date());
};

export const daySeries = (sessions: StudySession[], days: number): DayStats[] => {
  const today = startOfDay(new Date());
  const series: DayStats[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = addDays(today, -i);
    series.push({ key: dateKey(date), date, minutes: 0, sessions: 0, completedTasks: 0 });
  }
  const byKey = new Map(series.map((entry) => [entry.key, entry]));
  sessions.forEach((session) => {
    const bucket = byKey.get(dateKey(session.startedAt));
    if (bucket) {
      bucket.minutes += session.actualSeconds / 60;
      bucket.sessions += 1;
    }
  });
  return series;
};

export const studyStreak = (sessions: StudySession[]): number => {
  if (sessions.length === 0) return 0;
  const days = new Set(sessions.map((session) => dateKey(session.startedAt)));
  let streak = 0;
  let cursor = startOfDay(new Date());
  // A streak stays alive if there was study today, otherwise start from yesterday.
  if (!days.has(dateKey(cursor))) cursor = addDays(cursor, -1);
  while (days.has(dateKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
};

export const subjectMinutes = (
  sessions: StudySession[],
  subjects: { id: string; name: string; color: string }[],
): { id: string; name: string; color: string; minutes: number }[] => {
  const totals = new Map<string, number>();
  sessions.forEach((session) => {
    const key = session.subjectId ?? 'unassigned';
    totals.set(key, (totals.get(key) ?? 0) + session.actualSeconds / 60);
  });
  const rows = subjects.map((subject) => ({
    id: subject.id,
    name: subject.name,
    color: subject.color,
    minutes: Math.round(totals.get(subject.id) ?? 0),
  }));
  const unassigned = totals.get('unassigned') ?? 0;
  if (unassigned > 0) {
    rows.push({ id: 'unassigned', name: 'Unassigned', color: '#8a8a80', minutes: Math.round(unassigned) });
  }
  return rows.filter((row) => row.minutes > 0).sort((a, b) => b.minutes - a.minutes);
};

export const countSessions = (sessions: StudySession[], kind: StudySession['kind']): number =>
  sessions.filter((session) => session.kind === kind).length;

export const longestSession = (sessions: StudySession[]): number =>
  sessions.reduce((max, session) => Math.max(max, session.actualSeconds), 0);

/** Consecutive-day activity grid for the progress heatmap. */
export const activityGrid = (
  sessions: StudySession[],
  tasks: Task[],
  weeks = 12,
): { key: string; date: Date; minutes: number; level: number }[] => {
  const totalDays = weeks * 7;
  const series = daySeries(sessions, totalDays);
  const completedByDay = new Map<string, number>();
  tasks.forEach((task) => {
    if (task.completedAt) {
      const key = dateKey(task.completedAt);
      completedByDay.set(key, (completedByDay.get(key) ?? 0) + 1);
    }
  });
  return series.map((entry) => {
    const value = entry.minutes + (completedByDay.get(entry.key) ?? 0) * 10;
    const level = value === 0 ? 0 : value < 25 ? 1 : value < 60 ? 2 : value < 120 ? 3 : 4;
    return { key: entry.key, date: entry.date, minutes: Math.round(entry.minutes), level };
  });
};

export const weeklyGoalProgress = (data: AppData, goalHours = 10): number => {
  const weekStart = startOfDay(addDays(new Date(), -6));
  const minutes = minutesSince(data.sessions, weekStart);
  return Math.min(1, minutes / (goalHours * 60));
};

export const summarizeData = (data: AppData) => ({
  studyMinutesToday: Math.round(todayMinutes(data.sessions)),
  studyMinutesWeek: Math.round(minutesSince(data.sessions, startOfDay(addDays(new Date(), -6)))),
  studyMinutesTotal: Math.round(totalMinutes(data.sessions)),
  tasksDoneToday: completedTasksToday(data.tasks),
  tasksPending: pendingTasks(data.tasks).length,
  streak: studyStreak(data.sessions),
  pomodoros: countSessions(data.sessions, 'pomodoro'),
  feynman: countSessions(data.sessions, 'feynman'),
  notes: data.documents.length,
});
