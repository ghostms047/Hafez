import { useEffect, useRef } from 'react';
import { useStore } from '../lib/store';
import { useToast } from '../components/ui';
import { playChime } from '../lib/audio';
import { notifySystem } from '../lib/desktop';
import { formatTime } from '../lib/utils';

/**
 * Watches task reminders and fires real system notifications (Electron
 * Notification API on desktop, Web Notifications in the browser preview).
 */
export const useReminders = (): void => {
  const { data, updateTask } = useStore();
  const toast = useToast();
  const firedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const check = () => {
      const now = Date.now();
      data.tasks.forEach((task) => {
        if (!task.reminderAt || task.reminderFiredAt) return;
        if (firedRef.current.has(task.id)) return;
        const due = new Date(task.reminderAt).getTime();
        if (Number.isNaN(due) || due > now) return;
        // Ignore stale reminders from before the current launch window.
        if (now - due > 12 * 3600 * 1000) {
          updateTask(task.id, { reminderFiredAt: new Date().toISOString() });
          return;
        }
        firedRef.current.add(task.id);
        updateTask(task.id, { reminderFiredAt: new Date().toISOString() });
        if (task.reminderSound) playChime('reminder');
        toast(`Reminder: ${task.title}`, 'accent');
        void notifySystem('Hafez reminder', `${task.title} · ${formatTime(task.reminderAt)}`);
      });
    };
    check();
    const interval = window.setInterval(check, 15000);
    return () => window.clearInterval(interval);
  }, [data.tasks, updateTask, toast]);
};
