import { useEffect, useState } from 'preact/hooks';
import { toLocalDate, type LocalDate } from '../../domain/date';

/** Today's local date, refreshed every minute and when the page comes back into view. */
export function useToday(now: () => Date): LocalDate {
  const [today, setToday] = useState(() => toLocalDate(now()));
  useEffect(() => {
    const refresh = () => {
      setToday(toLocalDate(now()));
    };
    const timer = setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [now]);
  return today;
}
