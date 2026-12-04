import { useEffect, useState } from 'react';
import { Modal, Button, Field, TextInput, TextArea, Select, IconButton, Badge } from './ui';
import { Icon } from './Icon';
import { useStore } from '../lib/store';
import { useNav } from '../lib/nav';
import type { Priority, RecurrenceFreq, Task, TaskStatus } from '../lib/types';
import { addMinutes, fromInputValue, toDateTimeInput, uid } from '../lib/utils';
import { formatBytes } from '../lib/assets';

interface DraftState {
  title: string;
  description: string;
  subjectId: string;
  category: string;
  priority: Priority;
  status: TaskStatus;
  deadline: string;
  startDate: string;
  estimatedMinutes: string;
  recurrence: RecurrenceFreq;
  tags: string;
  notes: string;
  reminderAt: string;
  reminderSound: boolean;
  subtasks: { id: string; title: string; done: boolean }[];
  attachmentIds: string[];
}

const emptyDraft = (): DraftState => ({
  title: '',
  description: '',
  subjectId: '',
  category: '',
  priority: 'medium',
  status: 'todo',
  deadline: '',
  startDate: '',
  estimatedMinutes: '',
  recurrence: 'none',
  tags: '',
  notes: '',
  reminderAt: '',
  reminderSound: true,
  subtasks: [],
  attachmentIds: [],
});

const fromTask = (task: Task): DraftState => ({
  title: task.title,
  description: task.description,
  subjectId: task.subjectId ?? '',
  category: task.category,
  priority: task.priority,
  status: task.status,
  deadline: toDateTimeInput(task.deadline),
  startDate: toDateTimeInput(task.startDate),
  estimatedMinutes: task.estimatedMinutes ? String(task.estimatedMinutes) : '',
  recurrence: task.recurrence,
  tags: task.tags.join(', '),
  notes: task.notes,
  reminderAt: toDateTimeInput(task.reminderAt),
  reminderSound: task.reminderSound,
  subtasks: task.subtasks,
  attachmentIds: task.attachmentIds,
});

export const TaskDialog = ({
  open,
  task,
  onClose,
}: {
  open: boolean;
  task: Task | null;
  onClose: () => void;
}) => {
  const { data, createTask, updateTask, deleteTask } = useStore();
  const { studyTask } = useNav();
  const [draft, setDraft] = useState<DraftState>(emptyDraft);
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(task ? fromTask(task) : emptyDraft());
    setSubtaskDraft('');
    setConfirmDelete(false);
  }, [open, task]);

  const patch = <K extends keyof DraftState>(key: K, value: DraftState[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const save = () => {
    const payload = {
      title: draft.title.trim(),
      description: draft.description,
      subjectId: draft.subjectId || undefined,
      category: draft.category,
      priority: draft.priority,
      status: draft.status,
      deadline: fromInputValue(draft.deadline),
      startDate: fromInputValue(draft.startDate),
      estimatedMinutes: draft.estimatedMinutes ? Number(draft.estimatedMinutes) : undefined,
      recurrence: draft.recurrence,
      tags: draft.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      notes: draft.notes,
      reminderAt: fromInputValue(draft.reminderAt),
      reminderSound: draft.reminderSound,
      subtasks: draft.subtasks.filter((subtask) => subtask.title.trim()),
      attachmentIds: draft.attachmentIds,
      reminderFiredAt: undefined,
    };
    if (!payload.title) return;
    if (task) updateTask(task.id, payload);
    else createTask(payload);
    onClose();
  };

  const quickReminder = (minutes: number) => {
    patch('reminderAt', toDateTimeInput(addMinutes(new Date(), minutes).toISOString()));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? 'Edit task' : 'New task'}
      description={task ? 'Update details, schedule or tracking.' : 'Add a task to your study plan.'}
      size="lg"
      footer={
        <>
          {task ? (
            <Button
              variant="ghost"
              icon="trash"
              onClick={() => {
                if (confirmDelete) {
                  deleteTask(task.id);
                  onClose();
                } else {
                  setConfirmDelete(true);
                }
              }}
              style={confirmDelete ? { color: 'var(--danger)' } : undefined}
            >
              {confirmDelete ? 'Click again to delete' : 'Delete'}
            </Button>
          ) : null}
          {task && task.status !== 'completed' ? (
            <Button
              variant="ghost"
              icon="play"
              onClick={() => {
                onClose();
                studyTask(task);
              }}
            >
              Study this
            </Button>
          ) : null}
          <span className="grow" />
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} disabled={!draft.title.trim()}>
            {task ? 'Save changes' : 'Create task'}
          </Button>
        </>
      }
    >
      <Field label="Task title" htmlFor="task-title">
        <TextInput
          id="task-title"
          value={draft.title}
          placeholder="e.g. Study Chapter 4 — Cell membranes"
          onChange={(event) => patch('title', event.target.value)}
        />
      </Field>

      <Field label="Description" htmlFor="task-description">
        <TextArea
          id="task-description"
          value={draft.description}
          placeholder="What exactly needs to be done?"
          rows={2}
          onChange={(event) => patch('description', event.target.value)}
        />
      </Field>

      <div className="form-grid form-grid--3">
        <Field label="Subject">
          <Select value={draft.subjectId} onChange={(event) => patch('subjectId', event.target.value)}>
            <option value="">No subject</option>
            {data.subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Category">
          <TextInput
            value={draft.category}
            placeholder="Homework, reading…"
            onChange={(event) => patch('category', event.target.value)}
          />
        </Field>
        <Field label="Priority">
          <Select
            value={draft.priority}
            onChange={(event) => patch('priority', event.target.value as Priority)}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </Select>
        </Field>
      </div>

      <div className="form-grid form-grid--3">
        <Field label="Status">
          <Select
            value={draft.status}
            onChange={(event) => patch('status', event.target.value as TaskStatus)}
          >
            <option value="todo">To do</option>
            <option value="in-progress">In progress</option>
            <option value="completed">Completed</option>
          </Select>
        </Field>
        <Field label="Deadline">
          <TextInput
            type="datetime-local"
            value={draft.deadline}
            onChange={(event) => patch('deadline', event.target.value)}
          />
        </Field>
        <Field label="Start date">
          <TextInput
            type="datetime-local"
            value={draft.startDate}
            onChange={(event) => patch('startDate', event.target.value)}
          />
        </Field>
      </div>

      <div className="form-grid form-grid--3">
        <Field label="Estimated minutes" hint="Used for study sessions">
          <TextInput
            type="number"
            min={5}
            step={5}
            value={draft.estimatedMinutes}
            placeholder="45"
            onChange={(event) => patch('estimatedMinutes', event.target.value)}
          />
        </Field>
        <Field label="Repeats">
          <Select
            value={draft.recurrence}
            onChange={(event) => patch('recurrence', event.target.value as RecurrenceFreq)}
          >
            <option value="none">Does not repeat</option>
            <option value="daily">Every day</option>
            <option value="weekly">Every week</option>
            <option value="monthly">Every month</option>
          </Select>
        </Field>
        <Field label="Tags" hint="Comma separated">
          <TextInput
            value={draft.tags}
            placeholder="exam, chapter-4"
            onChange={(event) => patch('tags', event.target.value)}
          />
        </Field>
      </div>

      <section className="dialog-section">
        <div className="dialog-section__head">
          <h3>Subtasks</h3>
          <Badge>{draft.subtasks.filter((item) => item.done).length}/{draft.subtasks.length}</Badge>
        </div>
        <div className="subtask-list">
          {draft.subtasks.map((subtask, index) => (
            <div className="subtask-row" key={subtask.id}>
              <input
                type="checkbox"
                checked={subtask.done}
                aria-label={`Mark “${subtask.title}” done`}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    subtasks: current.subtasks.map((item, i) =>
                      i === index ? { ...item, done: event.target.checked } : item,
                    ),
                  }))
                }
              />
              <TextInput
                value={subtask.title}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    subtasks: current.subtasks.map((item, i) =>
                      i === index ? { ...item, title: event.target.value } : item,
                    ),
                  }))
                }
              />
              <IconButton
                icon="close"
                label="Remove subtask"
                onClick={() =>
                  setDraft((current) => ({
                    ...current,
                    subtasks: current.subtasks.filter((_, i) => i !== index),
                  }))
                }
              />
            </div>
          ))}
          <form
            className="subtask-add"
            onSubmit={(event) => {
              event.preventDefault();
              const title = subtaskDraft.trim();
              if (!title) return;
              setDraft((current) => ({
                ...current,
                subtasks: [...current.subtasks, { id: uid(), title, done: false }],
              }));
              setSubtaskDraft('');
            }}
          >
            <TextInput
              value={subtaskDraft}
              placeholder="Add a step and press Enter"
              onChange={(event) => setSubtaskDraft(event.target.value)}
            />
            <Button variant="quiet" icon="plus" type="submit" aria-label="Add subtask" />
          </form>
        </div>
      </section>

      <section className="dialog-section">
        <div className="dialog-section__head">
          <h3>Reminder</h3>
          <span className="tiny muted">Uses your system notifications and sound</span>
        </div>
        <div className="reminder-row">
          <TextInput
            type="datetime-local"
            value={draft.reminderAt}
            onChange={(event) => patch('reminderAt', event.target.value)}
          />
          <Button size="sm" variant="quiet" onClick={() => quickReminder(15)}>
            +15m
          </Button>
          <Button size="sm" variant="quiet" onClick={() => quickReminder(60)}>
            +1h
          </Button>
          <Button size="sm" variant="quiet" onClick={() => patch('reminderAt', '')}>
            Clear
          </Button>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={draft.reminderSound}
              onChange={(event) => patch('reminderSound', event.target.checked)}
            />
            Sound
          </label>
        </div>
      </section>

      <Field label="Notes" htmlFor="task-notes">
        <TextArea
          id="task-notes"
          value={draft.notes}
          rows={2}
          placeholder="Anything you want to remember while working on this"
          onChange={(event) => patch('notes', event.target.value)}
        />
      </Field>

      {data.files.length > 0 ? (
        <section className="dialog-section">
          <div className="dialog-section__head">
            <h3>Attachments</h3>
            <span className="tiny muted">References from your local library</span>
          </div>
          <div className="attachment-picker">
            {data.files.slice(0, 8).map((file) => {
              const selected = draft.attachmentIds.includes(file.id);
              return (
                <button
                  key={file.id}
                  type="button"
                  className={selected ? 'attachment-chip is-selected' : 'attachment-chip'}
                  onClick={() =>
                    patch(
                      'attachmentIds',
                      selected
                        ? draft.attachmentIds.filter((id) => id !== file.id)
                        : [...draft.attachmentIds, file.id],
                    )
                  }
                >
                  <Icon name="files" size={14} />
                  <span className="truncate">{file.name}</span>
                  <span className="faint tiny">{formatBytes(file.size)}</span>
                  {selected ? <Icon name="check" size={13} /> : null}
                </button>
              );
            })}
          </div>
        </section>
      ) : null}
    </Modal>
  );
};
