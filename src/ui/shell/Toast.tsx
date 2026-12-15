import { useEffect } from 'preact/hooks';

export interface ToastMessage {
  readonly id: number;
  readonly text: string;
  readonly undoLabel?: string;
}

export interface ToastProps {
  readonly toast: ToastMessage | null;
  readonly onUndo: () => void;
  readonly onDismiss: () => void;
}

const VISIBLE_MS = 5000;

/** A short message after an action, with Undo while it is visible. */
export function Toast({ toast, onUndo, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onDismiss, VISIBLE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [toast, onDismiss]);

  return (
    <div class="toast-region" role="status" aria-live="polite">
      {toast && (
        <div class="toast" key={toast.id}>
          <span>{toast.text}</span>
          {toast.undoLabel && (
            <button type="button" class="toast__undo" onClick={onUndo}>
              {toast.undoLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
