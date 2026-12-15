import { useMemo, useState } from 'preact/hooks';
import { parseCapture, type ParsedCapture } from '../../domain/capture/parse';
import type { LocalDate } from '../../domain/date';
import type { Translator } from '../../i18n';
import { repeatLabel, whenLabel } from '../format';
import type { Dictation } from '../../platform/ports';
import { useDictation } from '../hooks/useDictation';
import { MicIcon, PlusIcon } from '../icons';

export interface CaptureBarProps {
  readonly i18n: Translator;
  readonly today: LocalDate;
  readonly compact?: boolean;
  readonly onAdd: (parsed: ParsedCapture) => void;
  readonly inputRef: { current: HTMLInputElement | null };
  readonly dictation: Dictation | null;
  /** Where dictation could exist but is not offered (inside Claude): explains why. */
  readonly onDictationMissing?: (() => void) | undefined;
}

/** Quick capture: type naturally ("call mom friday 5pm"); the date is read as you type. */
export function CaptureBar({
  i18n,
  today,
  compact = false,
  onAdd,
  inputRef,
  dictation,
  onDictationMissing,
}: CaptureBarProps) {
  const [text, setText] = useState('');
  const mic = useDictation(dictation, i18n.locale, setText);
  const parsed = useMemo(() => parseCapture(text, today, i18n.locale), [text, today, i18n.locale]);
  const preview = [
    parsed.repeat ? repeatLabel(parsed.repeat, i18n) : '',
    parsed.today ? i18n.t('dates.today') : whenLabel(parsed.due, parsed.time, today, i18n),
  ]
    .filter(Boolean)
    .join(' · ');

  const submit = (event: Event) => {
    event.preventDefault();
    if (!parsed.title.trim()) return;
    onAdd(parsed);
    setText('');
  };

  return (
    <form class="capture" onSubmit={submit}>
      <label class="capture__field">
        <span class="visually-hidden">{i18n.t('capture.label')}</span>
        <input
          ref={inputRef}
          value={text}
          onInput={(event) => {
            setText(event.currentTarget.value);
          }}
          placeholder={i18n.t(compact ? 'capture.placeholderShort' : 'capture.placeholder')}
          autocomplete="off"
          enterkeyhint="done"
        />
        {preview && text.trim() && <span class="capture__preview">{preview}</span>}
        {!mic.available && onDictationMissing && (
          <button
            type="button"
            class="mic mic--off"
            aria-label={i18n.t('capture.mic')}
            onClick={(e) => {
              e.preventDefault();
              onDictationMissing();
            }}
          >
            <MicIcon />
          </button>
        )}
        {mic.available && (
          <button
            type="button"
            class={`mic${mic.listening ? ' mic--on' : ''}`}
            aria-label={i18n.t(mic.listening ? 'capture.micStop' : 'capture.mic')}
            aria-pressed={mic.listening}
            onClick={(e) => {
              e.preventDefault();
              mic.toggle(text);
              inputRef.current?.focus();
            }}
          >
            <MicIcon />
          </button>
        )}
      </label>
      <button
        type="submit"
        class="button button--primary capture__add"
        aria-label={i18n.t('capture.add')}
      >
        <PlusIcon />
      </button>
    </form>
  );
}
