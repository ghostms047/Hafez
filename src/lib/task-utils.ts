import type { Task } from './types';
import { addDays, dateKey, startOfDay } from './utils';

export { cn, formatMinutes, relativeDay, formatDuration } from './utils';

export const isOverdueLabel = (task: Task): boolean =>
  task.status !== 'completed' &&
  Boolean(task.deadline) &&
  new Date(task.deadline as string).getTime() < Date.now();

export const dueBucket = (task: Task): 'overdue' | 'today' | 'tomorrow' | 'week' | 'later' | 'none' => {
  if (!task.deadline) return 'none';
  const deadline = new Date(task.deadline);
  const today = startOfDay(new Date());
  if (deadline.getTime() < Date.now() && task.status !== 'completed') return 'overdue';
  const key = dateKey(deadline);
  if (key === dateKey(today)) return 'today';
  if (key === dateKey(addDays(today, 1))) return 'tomorrow';
  if (deadline.getTime() <= addDays(today, 7).getTime()) return 'week';
  return 'later';
};

export const BUCKET_ORDER = ['overdue', 'today', 'tomorrow', 'week', 'later', 'none'] as const;
export const BUCKET_LABEL: Record<(typeof BUCKET_ORDER)[number], string> = {
  overdue: 'Overdue',
  today: 'Today',
  tomorrow: 'Tomorrow',
  week: 'This week',
  later: 'Later',
  none: 'No deadline',
};

export const PRIORITY_ORDER: Record<Task['priority'], number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export const PRIORITY_LABEL: Record<Task['priority'], string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const nextDueTasks = (tasks: Task[], limit = 5): Task[] =>
  tasks
    .filter((task) => task.status !== 'completed' && task.deadline)
    .sort((a, b) => new Date(a.deadline as string).getTime() - new Date(b.deadline as string).getTime())
    .slice(0, limit);

export const todayAndOverdue = (tasks: Task[]): Task[] =>
  tasks.filter((task) => {
    if (task.status === 'completed') return false;
    if (!task.deadline) return false;
    const bucket = dueBucket(task);
    return bucket === 'today' || bucket === 'overdue';
  });
