import { useEffect, useState } from 'react';

/** Re-renders on an interval; used by countdown displays. */
export const useTick = (intervalMs = 1000): number => {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((value) => value + 1), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return tick;
};
