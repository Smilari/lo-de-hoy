/**
 * Animates a change to the task lists with the View Transitions API: rows that move glide
 * to their new place, new ones fade in and removed ones fade out. Where the API is missing
 * or the person prefers less motion, the change simply happens.
 */
let latest: Promise<void> = Promise.resolve();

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
  const transition = document.startViewTransition(async () => {
    update();
    await rendered();
  });
  latest = transition.updateCallbackDone.catch(() => undefined);
  // A skipped transition (another one started, or a duplicate name) is not an error here.
  transition.finished.catch(() => undefined);
}

/** Resolves once the latest animated change is in the DOM, e.g. to move focus after it. */
export function settled(): Promise<void> {
  return latest;
}

/** A row's transition name: CSS idents allow only some characters. */
export function transitionName(id: string): string {
  return `task-${id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}
