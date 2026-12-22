import type { UserStatus } from '../types';
import { Light, type LightState } from './Light';

interface RosterProps {
  users: string[];
  active: string | null;
  statuses: UserStatus[];
  onSelect: (username: string) => void;
  onRemove: (username: string) => void;
}

const SAYS = { playing: 'In a game', online: 'Online', offline: 'Offline', unknown: 'Checking' };

/** The players you have watched before, and what each one is doing. */
export function Roster({ users, active, statuses, onSelect, onRemove }: RosterProps) {
  if (users.length === 0) return null;

  return (
    <section className="roster" aria-label="Your players">
      <ul className="roster__list">
        {users.map((user) => {
          const isActive = user.toLowerCase() === active?.toLowerCase();
          const status = statuses.find((s) => s.id === user.toLowerCase());
          const state: LightState = status ? (status.playing ? 'playing' : status.online ? 'online' : 'offline') : 'unknown';
          return (
            <li key={user} className={`roster__item roster__item--${state}`}>
              <button
                className="roster__name"
                aria-current={isActive ? 'true' : undefined}
                onClick={() => onSelect(user)}
              >
                <Light state={state} />
                <span className="roster__who">{user}</span>
                <span className="roster__state">{SAYS[state]}</span>
              </button>
              <button className="roster__remove" aria-label={`Remove ${user}`} onClick={() => onRemove(user)}>
                <svg viewBox="0 0 10 10" aria-hidden="true">
                  <path d="M1.5 1.5l7 7m0-7l-7 7" />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
