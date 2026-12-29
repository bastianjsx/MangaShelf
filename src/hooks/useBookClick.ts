import { useCallback, useEffect, useRef } from 'react';

const DOUBLE_CLICK_MS = 280;

/**
 * Tells single clicks (or taps) from double ones. A single click has to wait to see
 * whether a second follows, so it only waits when there is a double-click action.
 */
export function useBookClick(onSingle: () => void, onDouble?: () => void) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancel = useCallback(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  return () => {
    if (!onDouble) {
      onSingle();
    } else if (timerRef.current !== null) {
      cancel();
      onDouble();
    } else {
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        onSingle();
      }, DOUBLE_CLICK_MS);
    }
  };
}
