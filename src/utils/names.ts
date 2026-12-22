import type { CSSProperties } from 'react';

/**
 * Lichess names run from 2 to 30 characters. Long ones are first set narrower,
 * then smaller, so every name fills one line of its square without a cut.
 * `max` is the largest size, in percent of the square's width.
 */
export function fitName(name: string, max: number, room = 98): CSSProperties {
  const wide = room / (name.length * 0.58);
  const narrow = room / (name.length * 0.49);
  return {
    fontSize: `${Math.min(max, narrow).toFixed(2)}cqi`,
    fontStretch: wide >= max ? '100%' : '75%',
  };
}

/** True for the made-up games of the example, which have no page on Lichess. */
export function isSampleId(id: string): boolean {
  return id.startsWith('sample-');
}
