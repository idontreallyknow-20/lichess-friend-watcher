export type LightState = 'playing' | 'online' | 'offline' | 'unknown';

/** The one sign this app is built on: a light that pulses in a game, glows online, and goes out offline. */
export function Light({ state }: { state: LightState }) {
  return <i className={`light light--${state}`} aria-hidden="true" />;
}
