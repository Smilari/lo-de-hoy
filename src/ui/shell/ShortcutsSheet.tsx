import { useEffect, useRef } from 'preact/hooks';
import type { MessageKey, Translator } from '../../i18n';

export interface ShortcutsSheetProps {
  readonly i18n: Translator;
  readonly onClose: () => void;
}

const KEYS: readonly (readonly [readonly string[], MessageKey])[] = [
  [['N'], 'shortcuts.capture'],
  [['J', 'K'], 'shortcuts.navigate'],
  [['X'], 'shortcuts.complete'],
  [['H'], 'shortcuts.today'],
  [['D'], 'shortcuts.later'],
  [['Alt', '↑', '↓'], 'shortcuts.reorder'],
  [['Delete'], 'shortcuts.delete'],
  [['Enter'], 'shortcuts.openTask'],
  [['F'], 'shortcuts.focus'],
  [['Z'], 'shortcuts.undo'],
  [['R'], 'shortcuts.review'],
  [['O'], 'shortcuts.goal'],
  [['?'], 'shortcuts.help'],
];

const GESTURES: readonly (readonly [MessageKey, MessageKey])[] = [
  ['shortcuts.drag', 'shortcuts.dragHint'],
  ['shortcuts.rightClick', 'shortcuts.rightClickHint'],
  ['shortcuts.swipeRight', 'shortcuts.complete'],
  ['shortcuts.swipeLeft', 'shortcuts.delete'],
];

/** Every shortcut and gesture, opened with "?" or from the settings. */
export function ShortcutsSheet({ i18n, onClose }: ShortcutsSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} class="sheet" aria-labelledby="shortcuts-title" onClose={onClose}>
      <div class="sheet__body">
        <h2 id="shortcuts-title" class="sheet__title">
          {i18n.t('shortcuts.title')}
        </h2>
        <h3 class="shortcuts__heading">{i18n.t('shortcuts.keys')}</h3>
        <dl class="shortcuts">
          {KEYS.map(([keys, label]) => (
            <div key={label} class="shortcuts__row">
              <dt>
                {keys.map((key) => (
                  <kbd key={key}>{key === 'Delete' ? i18n.t('shortcuts.deleteKey') : key}</kbd>
                ))}
              </dt>
              <dd>{i18n.t(label)}</dd>
            </div>
          ))}
        </dl>
        <h3 class="shortcuts__heading">{i18n.t('shortcuts.gestures')}</h3>
        <dl class="shortcuts">
          {GESTURES.map(([gesture, meaning]) => (
            <div key={gesture} class="shortcuts__row">
              <dt>{i18n.t(gesture)}</dt>
              <dd>{i18n.t(meaning)}</dd>
            </div>
          ))}
        </dl>
        <div class="sheet__actions">
          <span class="spacer" />
          <button
            type="button"
            class="button button--primary"
            onClick={() => dialog.current?.close()}
          >
            {i18n.t('shortcuts.done')}
          </button>
        </div>
      </div>
    </dialog>
  );
}
