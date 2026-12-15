import { useEffect, useState } from 'preact/hooks';

export type Route = 'home' | 'goals';

const read = (): Route => (location.hash === '#goals' ? 'goals' : 'home');

/** Screens are plain #names, which the artifact viewer and the browser both keep. */
export function useHashRoute(): [Route, (route: Route) => void] {
  const [route, setRoute] = useState<Route>(read);
  useEffect(() => {
    const update = () => {
      setRoute(read());
    };
    window.addEventListener('hashchange', update);
    return () => {
      window.removeEventListener('hashchange', update);
    };
  }, []);
  const go = (next: Route) => {
    location.hash = next === 'home' ? '' : next;
    setRoute(next);
    window.scrollTo({ top: 0 });
  };
  return [route, go];
}
