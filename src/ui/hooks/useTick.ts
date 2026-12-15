import { useEffect, useState } from 'preact/hooks';

/** Re-renders every `ms` while `active`, returning the injected clock's current time. */
export function useTick(now: () => Date, active: boolean, ms = 250): number {
  const [time, setTime] = useState(() => now().getTime());
  useEffect(() => {
    setTime(now().getTime());
    if (!active) return;
    const timer = setInterval(() => {
      setTime(now().getTime());
    }, ms);
    return () => {
      clearInterval(timer);
    };
  }, [now, active, ms]);
  return time;
}
