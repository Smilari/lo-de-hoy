import { useState } from 'preact/hooks';
import type { ImportPreview } from '../../domain/transfer';
import type { Translator } from '../../i18n';

export interface DataSectionProps {
  readonly i18n: Translator;
  /** Reads a file's text into a preview: null when the format is unknown. */
  readonly preview: (text: string) => ImportPreview | null;
  /** How many of the preview's tasks are not here yet. */
  readonly countNew: (preview: ImportPreview) => { open: number; done: number; goals: number };
  readonly onImport: (preview: ImportPreview) => void;
  /** Download (when the platform allows it) or copy the backup. */
  readonly backupMode: 'download' | 'copy';
  readonly onBackup: () => Promise<void>;
}

type Status =
  | { readonly kind: 'idle' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'ready'; readonly preview: ImportPreview };

const SOURCE_KEY = { backup: 'data.source.backup', legacy: 'data.source.legacy' } as const;

/** Import from a file and back up, inside Settings. */
export function DataSection({
  i18n,
  preview,
  countNew,
  onImport,
  backupMode,
  onBackup,
}: DataSectionProps) {
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [note, setNote] = useState('');

  const read = async (file: File) => {
    setNote('');
    try {
      const result = preview(await file.text());
      setStatus(
        result
          ? { kind: 'ready', preview: result }
          : { kind: 'error', message: i18n.t('data.unknown') },
      );
    } catch {
      setStatus({ kind: 'error', message: i18n.t('data.unreadable') });
    }
  };

  const backup = async () => {
    setNote('');
    try {
      await onBackup();
      if (backupMode === 'copy') setNote(i18n.t('data.copied'));
    } catch {
      setNote(i18n.t('data.saveFailed'));
    }
  };

  const ready = status.kind === 'ready' ? status.preview : null;
  const fresh = ready ? countNew(ready) : null;
  const total = fresh ? fresh.open + fresh.done + fresh.goals : 0;

  return (
    <section class="data" aria-labelledby="data-title">
      <h3 id="data-title" class="data__title">
        {i18n.t('data.title')}
      </h3>
      <p class="data__hint">{i18n.t('data.importHint')}</p>
      <div class="data__actions">
        <label class="button button--secondary file-button">
          {i18n.t('data.import')}
          <input
            type="file"
            accept="application/json,.json"
            class="visually-hidden"
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (file) void read(file);
            }}
          />
        </label>
        <button type="button" class="button button--ghost" onClick={() => void backup()}>
          {i18n.t(backupMode === 'download' ? 'data.backup' : 'data.copy')}
        </button>
      </div>
      {note && <p class="data__note">{note}</p>}
      {status.kind === 'error' && <p class="data__note data__note--error">{status.message}</p>}
      {ready && fresh && (
        <div class="data__preview" role="status">
          <strong>{i18n.t(SOURCE_KEY[ready.source])}</strong>
          {total > 0 ? (
            <>
              {fresh.open + fresh.done > 0 && (
                <p>
                  {i18n.plural('data.toAdd', fresh.open + fresh.done)}.{' '}
                  {i18n.t('data.split', { open: fresh.open, done: fresh.done })}
                </p>
              )}
              {fresh.goals > 0 && <p>{i18n.plural('data.goalsToAdd', fresh.goals)}</p>}
            </>
          ) : (
            <p>{i18n.t('data.nothingNew')}</p>
          )}
          {ready.skipped > 0 && <p>{i18n.plural('data.skipped', ready.skipped)}</p>}
          {ready.invalid > 0 && <p>{i18n.plural('data.invalid', ready.invalid)}</p>}
          <div class="data__actions">
            <button
              type="button"
              class="button button--ghost"
              onClick={() => {
                setStatus({ kind: 'idle' });
              }}
            >
              {i18n.t('data.cancel')}
            </button>
            {total > 0 && (
              <button
                type="button"
                class="button button--primary"
                onClick={() => {
                  onImport(ready);
                  setStatus({ kind: 'idle' });
                }}
              >
                {i18n.t('data.confirm')}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
