/**
 * Animates a change to the task lists with the View Transitions API: rows that move glide
 * to their new place, new ones fade in and removed ones fade out. Where the API is missing
 * or the person prefers less motion, the change simply happens.
 */
let latest: Promise<void> = Promise.resolve();
let running: ViewTransition | null = null;

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Lets the DOM catch up with a state change; Preact renders on the next task at the latest. */
const rendered = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

export function animate(update: () => void): void {
  if (typeof document.startViewTransition !== 'function' || reducedMotion()) {
    update();
    return;
  }
  // Quick taps (ticking and unticking the same task) must never wait on an animation:
  // finish the running one at once and apply this change directly.
  if (running) {
    running.skipTransition();
    // After the running change, in case its update has not been applied yet.
    latest = latest.then(update);
    return;
  }
  const transition = document.startViewTransition(async () => {
    update();
    await rendered();
  });
  running = transition;
  latest = transition.updateCallbackDone.catch(() => undefined);
  // A skipped transition (another one started, or a duplicate name) is not an error here.
  transition.finished
    .catch(() => undefined)
    .finally(() => {
      if (running === transition) running = null;
    });
}

/**
 * A soft crossfade of the whole page, for changes that swap every word or colour at once
 * (language, theme), which otherwise flash.
 */
export function crossfade(update: () => void): void {
  if (typeof document.startViewTransition !== 'function' || reducedMotion() || running) {
    update();
    return;
  }
  const root = document.documentElement;
  root.dataset.crossfade = '';
  const transition = document.startViewTransition(async () => {
    update();
    await rendered();
  });
  running = transition;
  latest = transition.updateCallbackDone.catch(() => undefined);
  transition.finished
    .catch(() => undefined)
    .finally(() => {
      delete root.dataset.crossfade;
      if (running === transition) running = null;
    });
}

/** Resolves once the latest animated change is in the DOM, e.g. to move focus after it. */
export function settled(): Promise<void> {
  return latest;
}

/** A row's transition name: CSS idents allow only some characters. */
export function transitionName(id: string): string {
  return `task-${id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}
