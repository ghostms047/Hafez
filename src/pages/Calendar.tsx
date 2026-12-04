import { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  IconButton,
  Modal,
  Segmented,
  Select,
  Switch,
  TextArea,
  TextInput,
} from '../components/ui';
import { Icon, type IconName } from '../components/Icon';
import { useStore } from '../lib/store';
import { useNav } from '../lib/nav';
import type { CalendarEvent, CalendarEventType } from '../lib/types';
import {
  addDays,
  cn,
  dateKey,
  formatTime,
  fromInputValue,
  startOfDay,
  toDateTimeInput,
} from '../lib/utils';

type ViewMode = 'day' | 'week' | 'month';

interface CalendarItem {
  id: string;
  title: string;
  date: Date;
  type: CalendarEventType | 'task' | 'session';
  kind: 'event' | 'task' | 'session';
  meta?: string;
  subjectId?: string;
  event?: CalendarEvent;
  allDay?: boolean;
}

const TYPE_LABEL: Record<CalendarEventType, string> = {
  exam: 'Exam',
  event: 'Event',
  'study-plan': 'Study plan',
  reminder: 'Reminder',
};

const TYPE_ICON: Record<string, IconName> = {
  exam: 'warning',
  event: 'calendar',
  'study-plan': 'study',
  reminder: 'bell',
  task: 'tasks',
  session: 'timer',
};

const startOfWeek = (date: Date): Date => {
  const day = startOfDay(date);
  const weekday = (day.getDay() + 6) % 7; // Monday first
  return addDays(day, -weekday);
};

const monthMatrix = (cursor: Date): Date[] => {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
};

export const CalendarPage = () => {
  const { data, saveEvent, deleteEvent } = useStore();
  const { navigate, openTaskDialog } = useNav();
  const [view, setView] = useState<ViewMode>('month');
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(new Date()));
  const [dialog, setDialog] = useState<{ open: boolean; event: CalendarEvent | null; date: Date }>({
    open: false,
    event: null,
    date: new Date(),
  });

  const items = useMemo<CalendarItem[]>(() => {
    const list: CalendarItem[] = [];
    data.tasks.forEach((task) => {
      if (!task.deadline) return;
      list.push({
        id: `task-${task.id}`,
        title: task.title,
        date: new Date(task.deadline),
        type: 'task',
        kind: 'task',
        meta: task.priority,
        subjectId: task.subjectId,
      });
    });
    data.events.forEach((event) => {
      list.push({
        id: `event-${event.id}`,
        title: event.title,
        date: new Date(event.start),
        type: event.type,
        kind: 'event',
        meta: TYPE_LABEL[event.type],
        subjectId: event.subjectId,
        event,
        allDay: event.allDay,
      });
    });
    data.sessions.forEach((session) => {
      list.push({
        id: `session-${session.id}`,
        title: session.title,
        date: new Date(session.startedAt),
        type: 'session',
        kind: 'session',
        meta: `${Math.round(session.actualSeconds / 60)} min`,
        subjectId: session.subjectId,
      });
    });
    return list.sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [data.events, data.sessions, data.tasks]);

  const itemsForDay = (day: Date): CalendarItem[] =>
    items.filter((item) => dateKey(item.date) === dateKey(day));

  const monthDays = useMemo(() => monthMatrix(cursor), [cursor]);
  const weekDays = useMemo(() => {
    const start = startOfWeek(cursor);
    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
  }, [cursor]);

  const heading =
    view === 'month'
      ? cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      : view === 'week'
        ? `${startOfWeek(cursor).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${addDays(startOfWeek(cursor), 6).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
        : cursor.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  const move = (direction: -1 | 1) => {
    if (view === 'month') setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + direction, 1));
    else if (view === 'week') setCursor(addDays(cursor, direction * 7));
    else setCursor(addDays(cursor, direction));
  };

  const dayItems = itemsForDay(selectedDay);

  return (
    <div className="page calendar-page">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">Schedule</p>
          <h1 className="page-title">Calendar</h1>
          <p className="page-subtitle">Deadlines, exams, reminders and scheduled study blocks in one timeline.</p>
        </div>
        <div className="page-actions">
          <Button variant="ghost" icon="tasks" onClick={() => openTaskDialog(null)}>
            New task
          </Button>
          <Button
            variant="primary"
            icon="plus"
            onClick={() => setDialog({ open: true, event: null, date: selectedDay })}
          >
            New event
          </Button>
        </div>
      </header>

      <div className="calendar-toolbar">
        <div className="row">
          <IconButton icon="chevron-left" label="Previous period" onClick={() => move(-1)} />
          <IconButton icon="chevron-right" label="Next period" onClick={() => move(1)} />
          <Button
            size="sm"
            variant="quiet"
            onClick={() => {
              const today = startOfDay(new Date());
              setCursor(today);
              setSelectedDay(today);
            }}
          >
            Today
          </Button>
        </div>
        <h2 className="calendar-heading">{heading}</h2>
        <Segmented
          value={view}
          ariaLabel="Calendar view"
          onChange={(next) => setView(next)}
          options={[
            { value: 'day', label: 'Day' },
            { value: 'week', label: 'Week' },
            { value: 'month', label: 'Month' },
          ]}
        />
      </div>

      <div className="calendar-layout">
        <Card className="calendar-card">
          {view === 'month' ? (
            <>
              <div className="calendar-weekdays">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                  <span key={day}>{day}</span>
                ))}
              </div>
              <div className="calendar-month">
                {monthDays.map((day) => {
                  const dayItemsList = itemsForDay(day);
                  const inMonth = day.getMonth() === cursor.getMonth();
                  const isToday = dateKey(day) === dateKey(new Date());
                  return (
                    <button
                      key={day.toISOString()}
                      type="button"
                      className={cn(
                        'calendar-day',
                        !inMonth && 'is-outside',
                        isToday && 'is-today',
                        dateKey(day) === dateKey(selectedDay) && 'is-selected',
                      )}
                      onClick={() => setSelectedDay(startOfDay(day))}
                      onDoubleClick={() => setDialog({ open: true, event: null, date: day })}
                    >
                      <span className="calendar-day__number">{day.getDate()}</span>
                      <span className="calendar-day__items">
                        {dayItemsList.slice(0, 2).map((item) => (
                          <span key={item.id} className={cn('cal-chip', `cal-chip--${item.type}`)}>
                            {item.title}
                          </span>
                        ))}
                        {dayItemsList.length > 2 ? (
                          <span className="cal-more">+{dayItemsList.length - 2} more</span>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : view === 'week' ? (
            <div className="calendar-week">
              {weekDays.map((day) => (
                <div
                  key={day.toISOString()}
                  className={cn('calendar-week__col', dateKey(day) === dateKey(new Date()) && 'is-today')}
                >
                  <button
                    type="button"
                    className="calendar-week__head"
                    onClick={() => {
                      setSelectedDay(startOfDay(day));
                      setCursor(day);
                      setView('day');
                    }}
                  >
                    <span>{day.toLocaleDateString(undefined, { weekday: 'short' })}</span>
                    <strong>{day.getDate()}</strong>
                  </button>
                  <div className="calendar-week__items">
                    {itemsForDay(day).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={cn('cal-block', `cal-chip--${item.type}`)}
                        onClick={() => {
                          if (item.event) setDialog({ open: true, event: item.event, date: item.date });
                          else setSelectedDay(startOfDay(day));
                        }}
                      >
                        <span className="cal-block__time">{item.allDay ? 'All day' : formatTime(item.date)}</span>
                        <span className="cal-block__title">{item.title}</span>
                      </button>
                    ))}
                    {itemsForDay(day).length === 0 ? (
                      <button
                        type="button"
                        className="calendar-week__add"
                        onClick={() => setDialog({ open: true, event: null, date: day })}
                      >
                        <Icon name="plus" size={12} /> Add
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="calendar-day-view">
              {Array.from({ length: 15 }, (_, index) => index + 7).map((hour) => {
                const hourItems = itemsForDay(cursor).filter(
                  (item) => item.allDay || item.date.getHours() === hour,
                );
                return (
                  <div key={hour} className="calendar-hour">
                    <span className="calendar-hour__label">{`${String(hour).padStart(2, '0')}:00`}</span>
                    <div className="calendar-hour__body">
                      {hourItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={cn('cal-block', `cal-chip--${item.type}`)}
                          onClick={() => {
                            if (item.event) setDialog({ open: true, event: item.event, date: item.date });
                          }}
                        >
                          <span className="cal-block__title">{item.title}</span>
                          <span className="cal-block__time">{item.meta}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              <div className="row row--between calendar-day-view__foot">
                <span className="tiny muted">
                  {itemsForDay(cursor).length} items on {cursor.toLocaleDateString()}
                </span>
                <div className="row">
                  <Button
                    size="sm"
                    variant="quiet"
                    icon="study"
                    onClick={() => navigate('study')}
                  >
                    Start a study session
                  </Button>
                  <Button size="sm" variant="secondary" icon="plus" onClick={() => setDialog({ open: true, event: null, date: cursor })}>
                    Add event
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>

        <div className="calendar-side">
          <Card>
            <CardHeader
              title={selectedDay.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
              icon="calendar"
              action={
                <IconButton
                  icon="plus"
                  label="Add event on this day"
                  onClick={() => setDialog({ open: true, event: null, date: selectedDay })}
                />
              }
            />
            {dayItems.length === 0 ? (
              <p className="small muted calendar-side__empty">Nothing scheduled. Use the day for a review or a free block.</p>
            ) : (
              <ul className="calendar-agenda">
                {dayItems.map((item) => (
                  <li key={item.id}>
                    <span className={cn('calendar-agenda__icon', `cal-bg--${item.type}`)}>
                      <Icon name={TYPE_ICON[item.type]} size={14} />
                    </span>
                    <button
                      type="button"
                      className="calendar-agenda__body"
                      onClick={() => {
                        if (item.event) setDialog({ open: true, event: item.event, date: item.date });
                        else if (item.kind === 'task') navigate('tasks');
                        else navigate('progress');
                      }}
                    >
                      <strong className="truncate">{item.title}</strong>
                      <span className="tiny muted">
                        {item.allDay ? 'All day' : formatTime(item.date)}
                        {item.meta ? ` · ${item.meta}` : ''}
                      </span>
                    </button>
                    {item.event ? (
                      <Badge tone={item.type === 'exam' ? 'danger' : item.type === 'study-plan' ? 'accent' : 'neutral'}>
                        {item.type in TYPE_LABEL ? TYPE_LABEL[item.type as CalendarEventType] : 'Entry'}
                      </Badge>
                    ) : (
                      <Badge tone="neutral">{item.kind === 'task' ? 'Deadline' : 'Session'}</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="row">
              <Button size="sm" variant="quiet" icon="play" block onClick={() => navigate('study')}>
                Schedule focus time
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader title="Legend" icon="info" />
            <ul className="calendar-legend">
              <li><span className="cal-dot cal-bg--task" /> Task deadline</li>
              <li><span className="cal-dot cal-bg--exam" /> Exam</li>
              <li><span className="cal-dot cal-bg--study-plan" /> Planned study</li>
              <li><span className="cal-dot cal-bg--session" /> Completed session</li>
            </ul>
          </Card>
        </div>
      </div>

      <EventDialog
        open={dialog.open}
        event={dialog.event}
        date={dialog.date}
        onClose={() => setDialog({ open: false, event: null, date: dialog.date })}
        onSave={(payload) => {
          saveEvent(payload);
          setDialog({ open: false, event: null, date: dialog.date });
        }}
        onDelete={(id) => {
          deleteEvent(id);
          setDialog({ open: false, event: null, date: dialog.date });
        }}
      />
    </div>
  );
};

const EventDialog = ({
  open,
  event,
  date,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  event: CalendarEvent | null;
  date: Date;
  onClose: () => void;
  onSave: (event: Partial<CalendarEvent> & { title: string }) => void;
  onDelete: (id: string) => void;
}) => {
  const { data } = useStore();
  const [title, setTitle] = useState(event?.title ?? '');
  const [type, setType] = useState<CalendarEventType>(event?.type ?? 'event');
  const [start, setStart] = useState(toDateTimeInput(event?.start ?? date.toISOString()));
  const [end, setEnd] = useState(toDateTimeInput(event?.end));
  const [allDay, setAllDay] = useState(event?.allDay ?? false);
  const [subjectId, setSubjectId] = useState(event?.subjectId ?? '');
  const [notes, setNotes] = useState(event?.notes ?? '');
  const [key, setKey] = useState(event?.id ?? 'new');

  // Reset the draft whenever a different event is opened.
  const currentKey = event?.id ?? `${open}-${date.toDateString()}`;
  if (key !== currentKey) {
    setKey(currentKey);
    setTitle(event?.title ?? '');
    setType(event?.type ?? 'event');
    setStart(toDateTimeInput(event?.start ?? date.toISOString()));
    setEnd(toDateTimeInput(event?.end));
    setAllDay(event?.allDay ?? false);
    setSubjectId(event?.subjectId ?? '');
    setNotes(event?.notes ?? '');
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={event ? 'Edit calendar entry' : 'New calendar entry'}
      size="md"
      footer={
        <>
          {event ? (
            <Button variant="ghost" icon="trash" onClick={() => onDelete(event.id)}>
              Delete
            </Button>
          ) : null}
          <span className="grow" />
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!title.trim()}
            onClick={() =>
              onSave({
                id: event?.id,
                title: title.trim(),
                type,
                start: fromInputValue(start) ?? new Date().toISOString(),
                end: fromInputValue(end),
                allDay,
                subjectId: subjectId || undefined,
                notes,
                createdAt: event?.createdAt,
              })
            }
          >
            Save
          </Button>
        </>
      }
    >
      <Field label="Title">
        <TextInput value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Biology midterm" />
      </Field>
      <div className="form-grid form-grid--2">
        <Field label="Type">
          <Select value={type} onChange={(event) => setType(event.target.value as CalendarEventType)}>
            <option value="event">Event</option>
            <option value="exam">Exam</option>
            <option value="study-plan">Study plan</option>
            <option value="reminder">Reminder</option>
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
        <Field label="Starts">
          <TextInput type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} />
        </Field>
        <Field label="Ends">
          <TextInput type="datetime-local" value={end} onChange={(event) => setEnd(event.target.value)} />
        </Field>
      </div>
      <Switch checked={allDay} onChange={setAllDay} label="All day" />
      <Field label="Notes">
        <TextArea value={notes} rows={3} onChange={(event) => setNotes(event.target.value)} />
      </Field>
    </Modal>
  );
};
