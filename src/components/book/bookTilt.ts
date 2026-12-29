import type { CSSProperties } from 'react';

/** Leans a book on its lower corner, so it still rests on the board. */
export function getTiltStyle(tilt?: number): CSSProperties | undefined {
  if (!tilt) return undefined;
  return {
    rotate: `${tilt}deg`,
    transformOrigin: tilt > 0 ? '100% 100%' : '0% 100%',
  };
}
