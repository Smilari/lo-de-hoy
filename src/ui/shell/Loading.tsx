import { useEffect, useState } from 'preact/hooks';

/** Shown until every list has loaded; it appears only if loading takes a moment. */
export function Loading({ label }: { readonly label: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(true);
    }, 400);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  return (
    <div class="loading" role="status" aria-live="polite">
      {visible && (
        <>
          <span class="loading__dot" aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </div>
  );
}
