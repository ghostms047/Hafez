import type { Task } from '../lib/types';
import { useStore } from '../lib/store';
import { useNav } from '../lib/nav';
import { Checkbox, IconButton } from './ui';
import { Icon } from './Icon';
import { cn, formatMinutes, isOverdueLabel, relativeDay } from '../lib/task-utils';

export const TaskRow = ({
  task,
  compact,
  draggable,
  onDragStart,
  onDragOver,
  onDrop,
}: {
  task: Task;
  compact?: boolean;
  draggable?: boolean;
  onDragStart?: (event: React.DragEvent) => void;
  onDragOver?: (event: React.DragEvent) => void;
  onDrop?: (event: React.DragEvent) => void;
}) => {
  const { data, updateTask } = useStore();
  const { openTaskDialog, studyTask } = useNav();
  const subject = data.subjects.find((item) => item.id === task.subjectId);
  const done = task.status === 'completed';
  const overdue = isOverdueLabel(task);
  const subtasksDone = task.subtasks.filter((item) => item.done).length;

  return (
    <div
      className={cn('task-row', done && 'is-done', compact && 'task-row--compact')}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      data-task-id={task.id}
    >
      {draggable ? (
        <span className="task-row__grip" aria-hidden="true">
          <Icon name="drag" size={14} />
        </span>
      ) : null}
      <Checkbox
        checked={done}
        onChange={(checked) => updateTask(task.id, { status: checked ? 'completed' : 'todo' })}
        label={<span className="sr-only">Complete {task.title}</span>}
      />
      <button type="button" className="task-row__main" onClick={() => openTaskDialog(task)}>
        <span className="task-row__title">{task.title}</span>
        <span className="task-row__meta">
          {subject ? (
            <span className="subject-dot-label">
              <span className="subject-dot" style={{ background: subject.color }} />
              {subject.name}
            </span>
          ) : null}
          {task.deadline ? (
            <span className={cn('task-row__date', overdue && 'is-overdue')}>
              <Icon name="clock" size={12} />
              {relativeDay(task.deadline)}
            </span>
          ) : null}
          {task.estimatedMinutes ? <span>{formatMinutes(task.estimatedMinutes)}</span> : null}
          {task.subtasks.length > 0 ? (
            <span>
              {subtasksDone}/{task.subtasks.length} steps
            </span>
          ) : null}
          {task.tags.slice(0, 2).map((tag) => (
            <span key={tag} className="tag-inline">
              #{tag}
            </span>
          ))}
        </span>
      </button>
      <span className={cn('priority-mark', `priority-mark--${task.priority}`)} title={`${task.priority} priority`}>
        <span className="sr-only">{task.priority} priority</span>
      </span>
      {!done ? (
        <IconButton
          icon="play"
          label={`Start a study session for ${task.title}`}
          className="task-row__study"
          onClick={() => studyTask(task)}
        />
      ) : null}
    </div>
  );
};
