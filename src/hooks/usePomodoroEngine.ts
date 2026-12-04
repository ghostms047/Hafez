import { useEffect, useRef } from 'react';
import { useStore } from '../lib/store';
import type { PomodoroRun } from '../lib/types';
import { playChime } from '../lib/audio';
import { notifySystem } from '../lib/desktop';

const phaseLength = (run: PomodoroRun, phase: PomodoroRun['phase']): number => {
  const minutes =
    phase === 'study'
      ? run.config.studyMinutes
      : phase === 'short-break'
        ? run.config.shortBreakMinutes
        : run.config.longBreakMinutes;
  return Math.max(1, Math.round(minutes)) * 60000;
};

/**
 * Runs the Pomodoro state machine for the whole application, so a session keeps
 * going while the user moves between sections. The run is persisted, which means
 * the timer survives navigation and is recovered after a restart.
 */
export const usePomodoroEngine = (): void => {
  const { data, setPomodoroRun, updatePomodoroRun, addSession } = useStore();
  const run = data.pomodoroRun;
  const recoveredRef = useRef<string | null>(null);

  useEffect(() => {
    if (!run) return;

    const key = `${run.id}:${run.phase}:${run.cycle}:${run.startedAt}`;
    if (!run.pausedAt && run.endsAt < Date.now() - 60000 && recoveredRef.current !== key) {
      // The app was closed mid-phase. Do not silently skip the phase: pause it
      // so the user can decide to resume or restart.
      recoveredRef.current = key;
      updatePomodoroRun({ pausedAt: Date.now(), remainingMs: 0 });
      return;
    }

    const advance = (current: PomodoroRun) => {
      const endedMinutes = Math.round(current.durationMs / 60000);
      const log = [
        ...current.cycleLog,
        { phase: current.phase, minutes: endedMinutes, endedAt: Date.now() },
      ];

      if (current.phase === 'study') {
        const skipped = current.skipped === true;
        if (!skipped) {
          addSession({
            kind: 'pomodoro',
            title: current.sessionTitle,
            subjectId: current.subjectId,
            startedAt: new Date(current.startedAt).toISOString(),
            endedAt: new Date().toISOString(),
            plannedMinutes: endedMinutes,
            actualSeconds: Math.round(current.durationMs / 1000),
            completed: true,
          });
        }
        const finishedCycles = current.cycle;
        const completedStudyMs = current.completedStudyMs + (skipped ? 0 : current.durationMs);
        if (current.targetCycles > 0 && finishedCycles >= current.targetCycles) {
          setPomodoroRun(null);
          if (current.config.sound) playChime('end');
          if (current.config.notifications) {
            void notifySystem('Pomodoro complete', `${current.sessionTitle} — all cycles finished.`);
          }
          return;
        }
        if (current.config.sound) playChime('break');
        if (current.config.notifications) {
          void notifySystem('Study block complete', 'Take a break — you earned it.');
        }
        const longBreak = finishedCycles % Math.max(1, current.config.cycles) === 0;
        const nextPhase: PomodoroRun['phase'] = longBreak ? 'long-break' : 'short-break';
        const durationMs = phaseLength(current, nextPhase);
        const auto = current.config.autoStart;
        setPomodoroRun({
          ...current,
          phase: nextPhase,
          durationMs,
          startedAt: Date.now(),
          endsAt: Date.now() + durationMs,
          pausedAt: auto ? undefined : Date.now(),
          remainingMs: auto ? undefined : durationMs,
          cycleLog: log,
          completedStudyMs,
          skipped: false,
        });
        return;
      }

      if (current.config.sound) playChime('start');
      if (current.config.notifications) {
        void notifySystem('Break over', 'Back to the next study block.');
      }
      const durationMs = phaseLength(current, 'study');
      const auto = current.config.autoStart;
      setPomodoroRun({
        ...current,
        phase: 'study',
        cycle: current.cycle + 1,
        durationMs,
        startedAt: Date.now(),
        endsAt: Date.now() + durationMs,
        pausedAt: auto ? undefined : Date.now(),
        remainingMs: auto ? undefined : durationMs,
        cycleLog: log,
        skipped: false,
      });
    };

    const tick = () => {
      if (run.pausedAt) return;
      if (Date.now() >= run.endsAt) advance(run);
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [run, addSession, setPomodoroRun, updatePomodoroRun]);
};
