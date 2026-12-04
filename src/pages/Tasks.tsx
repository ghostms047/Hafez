import { useMemo, useRef, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  Segmented,
  Select,
  TextInput,
} from '../components/ui';
import { Icon } from '../components/Icon';
import { TaskRow } from '../components/TaskRow';
import { TaskDialog } from '../components/TaskDialog';
import { useStore } from '../lib/store';
import type { Priority, Task, TaskStatus } from '../lib/types';
import {
  BUCKET_LABEL,
  BUCKET_ORDER,
  PRIORITY_LABEL,
  PRIORITY_ORDER,
  dueBucket,
  isOverdueLabel,
} from '../lib/task-utils';
import { cn, dateKey, relativeDay } from '../lib/utils';

type View = 'today' | 'upcoming' | 'overdue' | 'all' | 'completed';
type Layout = 'list' | 'board';
type GroupBy = 'due' | 'priority' | 'subject' | 'status';
type SortBy = 'manual' | 'deadline' | 'priority' | 'created';

const STATUS_COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: 'todo', label: 'To do' },
  { status: 'in-progress', label: 'In progress' },
  { status: 'completed', label: 'Completed' },
];

export const TasksPage = () => {
  const { data, reorderTasks, updateTask } = useStore();

  const [view, setView] = useState<View>('all');
  const [layout, setLayout] = useState<Layout>('list');
  const [groupBy, setGroupBy] = useState<GroupBy>('due');
  const [sortBy, setSortBy] = useState<SortBy>('manual');
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'' | Priority>('');
  const [dialog, setDialog] = useState<{ open: boolean; task: Task | null }>({ open: false, task: null });
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    let tasks = data.tasks.filter((task) => {
      if (view === 'completed') return task.status === 'completed';
      if (task.status === 'completed') return false;
      if (view === 'today') return dueBucket(task) === 'today' || isOverdueLabel(task);
      if (view === 'overdue') return isOverdueLabel(task);
      if (view === 'upcoming') {
        const bucket = dueBucket(task);
        return bucket === 'tomorrow' || bucket === 'week' || bucket === 'later';
      }
      return true;
    });
    if (query) {
      tasks = tasks.filter((task) => {
        const haystack = [task.title, task.description, task.notes, task.category, ...task.tags]
          .join(' ')
          .toLowerCase();
        return haystack.includes(query);
      });
    }
    if (subjectFilter) tasks = tasks.filter((task) => task.subjectId === subjectFilter);
    if (priorityFilter) tasks = tasks.filter((task) => task.priority === priorityFilter);

    if (sortBy === 'deadline') {
      tasks = [...tasks].sort((a, b) => {
        if (!a.deadline && !b.deadline) return a.order - b.order;
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return a.deadline.localeCompare(b.deadline);
      });
    } else if (sortBy === 'priority') {
      tasks = [...tasks].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
    } else if (sortBy === 'created') {
      tasks = [...tasks].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } else {
      tasks = [...tasks].sort((a, b) => a.order - b.order);
    }
    return tasks;
  }, [data.tasks, priorityFilter, search, sortBy, subjectFilter, view]);

  const groups = useMemo(() => {
    const map = new Map<string, Task[]>();
    visible.forEach((task) => {
      let key: string;
      if (groupBy === 'due') key = dueBucket(task);
      else if (groupBy === 'priority') key = task.priority;
      else if (groupBy === 'status') key = task.status;
      else key = task.subjectId ?? 'none';
      const list = map.get(key) ?? [];
      list.push(task);
      map.set(key, list);
    });
    const entries = [...map.entries()];
    if (groupBy === 'due') {
      entries.sort(
        (a, b) => BUCKET_ORDER.indexOf(a[0] as (typeof BUCKET_ORDER)[number]) - BUCKET_ORDER.indexOf(b[0] as (typeof BUCKET_ORDER)[number]),
      );
    } else if (groupBy === 'priority') {
      entries.sort(
        (a, b) => PRIORITY_ORDER[a[0] as Priority] - PRIORITY_ORDER[b[0] as Priority],
      );
    } else if (groupBy === 'status') {
      entries.sort((a, b) => STATUS_COLUMNS.findIndex((c) => c.status === a[0]) - STATUS_COLUMNS.findIndex((c) => c.status === b[0]));
    } else {
      entries.sort((a, b) => {
        const an = data.subjects.find((s) => s.id === a[0])?.name ?? 'zzz';
        const bn = data.subjects.find((s) => s.id === b[0])?.name ?? 'zzz';
        return an.localeCompare(bn);
      });
    }
    return entries;
  }, [data.subjects, groupBy, visible]);

  const groupLabel = (key: string): string => {
    if (groupBy === 'due') return BUCKET_LABEL[key as keyof typeof BUCKET_LABEL] ?? 'No deadline';
    if (groupBy === 'priority') return PRIORITY_LABEL[key as Priority] ?? key;
    if (groupBy === 'status') return STATUS_COLUMNS.find((column) => column.status === key)?.label ?? key;
    return data.subjects.find((subject) => subject.id === key)?.name ?? 'No subject';
  };

  const handleDropOnTask = (targetId: string) => {
    if (!dragging || dragging === targetId) return;
    const ids = [...data.tasks].sort((a, b) => a.order - b.order).map((task) => task.id);
    const from = ids.indexOf(dragging);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    ids.splice(from, 1);
    ids.splice(to, 0, dragging);
    reorderTasks(ids);
    setDragging(null);
  };

  const handleDropOnColumn = (status: TaskStatus) => {
    if (dragging) updateTask(dragging, { status });
    setDragging(null);
    setDragOverColumn(null);
  };

  const counts = {
    today: data.tasks.filter((task) => task.status !== 'completed' && (dueBucket(task) === 'today' || isOverdueLabel(task))).length,
    upcoming: data.tasks.filter((task) => task.status !== 'completed' && ['tomorrow', 'week', 'later'].includes(dueBucket(task))).length,
    overdue: data.tasks.filter((task) => isOverdueLabel(task)).length,
    all: data.tasks.filter((task) => task.status !== 'completed').length,
    completed: data.tasks.filter((task) => task.status === 'completed').length,
  };

  return (
    <div className="page tasks-page">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">Plan</p>
          <h1 className="page-title">Tasks</h1>
          <p className="page-subtitle">
            Everything you owe your future self — deadlines, subtasks, reminders and study sessions.
          </p>
        </div>
        <div className="page-actions">
          <Button variant="primary" icon="plus" onClick={() => setDialog({ open: true, task: null })}>
            New task
          </Button>
        </div>
      </header>

      <div className="tasks-toolbar">
        <Segmented
          value={view}
          ariaLabel="Task view"
          onChange={(next) => setView(next)}
          options={[
            { value: 'today', label: `Today${counts.today ? ` ${counts.today}` : ''}` },
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'overdue', label: `Overdue${counts.overdue ? ` ${counts.overdue}` : ''}` },
            { value: 'all', label: 'All' },
            { value: 'completed', label: 'Completed' },
          ]}
        />
        <div className="tasks-toolbar__right">
          <TextInput
            ref={searchRef}
            data-search-input
            icon="search"
            placeholder="Search tasks"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="tasks-search"
            aria-label="Search tasks"
          />
          <Segmented
            value={layout}
            size="sm"
            ariaLabel="Task layout"
            onChange={(next) => setLayout(next)}
            options={[
              { value: 'list', label: '', icon: 'list' },
              { value: 'board', label: '', icon: 'columns' },
            ]}
          />
        </div>
      </div>

      <div className="tasks-filters">
        <label className="filter-label">
          <span>Subject</span>
          <Select value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)}>
            <option value="">All subjects</option>
            {data.subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="filter-label">
          <span>Priority</span>
          <Select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value as Priority | '')}>
            <option value="">Any priority</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>
        </label>
        <label className="filter-label">
          <span>Sort</span>
          <Select value={sortBy} onChange={(event) => setSortBy(event.target.value as SortBy)}>
            <option value="manual">Manual order</option>
            <option value="deadline">Deadline</option>
            <option value="priority">Priority</option>
            <option value="created">Newest</option>
          </Select>
        </label>
        {layout === 'list' ? (
          <label className="filter-label">
            <span>Group</span>
            <Select value={groupBy} onChange={(event) => setGroupBy(event.target.value as GroupBy)}>
              <option value="due">By due date</option>
              <option value="priority">By priority</option>
              <option value="subject">By subject</option>
              <option value="status">By status</option>
            </Select>
          </label>
        ) : null}
        <span className="grow" />
        <span className="tiny muted">{visible.length} shown</span>
      </div>

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon="tasks"
            title={search ? 'No tasks match your search' : view === 'completed' ? 'No completed tasks yet' : 'No tasks here'}
            description={
              search
                ? 'Try a different title, tag or subject.'
                : 'Add a task with a deadline, or relax — this view is clear.'
            }
            action={
              <Button variant="primary" icon="plus" onClick={() => setDialog({ open: true, task: null })}>
                New task
              </Button>
            }
          />
        </Card>
      ) : layout === 'board' ? (
        <div className="board">
          {STATUS_COLUMNS.map((column) => {
            const columnTasks = visible.filter((task) => task.status === column.status);
            return (
              <section
                key={column.status}
                className={cn('board-column', dragOverColumn === column.status && 'is-drag-over')}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragOverColumn(column.status);
                }}
                onDragLeave={() => setDragOverColumn(null)}
                onDrop={() => handleDropOnColumn(column.status)}
              >
                <header className="board-column__head">
                  <span className="board-column__title">{column.label}</span>
                  <Badge>{columnTasks.length}</Badge>
                </header>
                <div className="board-column__body">
                  {columnTasks.map((task) => {
                    const subject = data.subjects.find((item) => item.id === task.subjectId);
                    return (
                      <article
                        key={task.id}
                        className={cn('task-card', task.status === 'completed' && 'is-done')}
                        draggable
                        onDragStart={() => setDragging(task.id)}
                        onDragEnd={() => setDragging(null)}
                        onClick={() => setDialog({ open: true, task })}
                      >
                        <div className="task-card__top">
                          <span className={cn('priority-mark', `priority-mark--${task.priority}`)} />
                          <span className="task-card__title">{task.title}</span>
                        </div>
                        {task.description ? <p className="task-card__desc">{task.description}</p> : null}
                        <div className="task-card__meta">
                          {subject ? (
                            <span className="subject-dot-label">
                              <span className="subject-dot" style={{ background: subject.color }} />
                              {subject.name}
                            </span>
                          ) : null}
                          {task.deadline ? (
                            <span className={cn(isOverdueLabel(task) && 'is-overdue')}>
                              <Icon name="clock" size={12} /> {relativeDay(task.deadline)}
                            </span>
                          ) : null}
                        </div>
                        {task.subtasks.length > 0 ? (
                          <div className="task-card__progress">
                            <span className="tiny muted">
                              {task.subtasks.filter((item) => item.done).length}/{task.subtasks.length} steps
                            </span>
                            <span className="progress">
                              <span
                                className="progress__fill"
                                style={{
                                  width: `${(task.subtasks.filter((item) => item.done).length / task.subtasks.length) * 100}%`,
                                }}
                              />
                            </span>
                          </div>
                        ) : null}
                      </article>
                    );
                  })}
                  {columnTasks.length === 0 ? (
                    <p className="board-column__empty">Drop a task here</p>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="task-groups">
          {groups.map(([key, tasks]) => (
            <section key={key} className="task-group">
              <header className="task-group__head">
                <h2 className="section-title">{groupLabel(key)}</h2>
                <span className="task-group__count">{tasks.length}</span>
              </header>
              <div className="task-list">
                {tasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    draggable
                    onDragStart={() => setDragging(task.id)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => handleDropOnTask(task.id)}
                  />
                ))}
              </div>
              {groupBy === 'due' && key === 'today' && tasks.length > 0 ? (
                <p className="task-group__hint">Deadlines with today’s date: {dateKey(new Date())}</p>
              ) : null}
            </section>
          ))}
        </div>
      )}

      <TaskDialog
        open={dialog.open}
        task={dialog.task}
        onClose={() => setDialog({ open: false, task: null })}
      />
      <span className="sr-only" aria-live="polite">
        {visible.length} tasks visible
      </span>
      <IconButton icon="refresh" label="Reset view" className="sr-only" onClick={() => setSearch('')} />
    </div>
  );
};
