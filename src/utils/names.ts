import type { CSSProperties } from 'react';

/**
 * Lichess names run from 2 to 30 characters. Long ones are set smaller, so every name fits one line without a cut.
 * `max` is the largest size, in percent of the container's width.
 */
export function fitName(name: string, max: number, room = 98): CSSProperties {
  return { fontSize: `${Math.min(max, room / (name.length * 0.53)).toFixed(2)}cqi` };
}

/** True for the made-up games of the example, which have no page on Lichess. */
export function isSampleId(id: string): boolean {
  return id.startsWith('sample-');
}
