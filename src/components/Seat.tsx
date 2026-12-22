import { useMemo, type ReactNode } from 'react';
import type { LiveGameSummary } from '../api/lichess';
import { useNow } from '../hooks/useNow';
import type { GameColor, GameRecord, UserStatus } from '../types';
import { formatDuration, formatSigned, timeAgo } from '../utils/format';
import { fitName, isSampleId } from '../utils/names';
import { speedLabel } from '../utils/speeds';
import { Light, type LightState } from './Light';

interface SeatProps {
  username: string;
  status: UserStatus | null;
  unknown: boolean;
  error: string | null;
  summary: LiveGameSummary | null;
  gameDetectedAt: number | null;
  games: GameRecord[];
  gamesLoading: boolean;
  alert: ReactNode;
}

const RESULT: Record<GameRecord['result'], string> = { win: 'Won', loss: 'Lost', draw: 'Drew' };
const NAME = { white: 'White', black: 'Black' };

/** Which colour a player has in a game, or null when the summary does not say. */
export function colorIn(summary: LiveGameSummary | null, name: string): GameColor | null {
  if (summary?.white.name.toLowerCase() === name.toLowerCase()) return 'white';
  if (summary?.black.name.toLowerCase() === name.toLowerCase()) return 'black';
  return null;
}

/** Who you are following and what they are doing this second. */
export function Seat({
  username,
  status,
  unknown,
  error,
  summary,
  gameDetectedAt,
  games,
  gamesLoading,
  alert,
}: SeatProps) {
  const now = useNow(1000);
  const name = status?.name ?? username;
  const gameId = status?.playing ? status.playingId : null;
  const last = useMemo(() => [...games].sort((a, b) => b.endTime - a.endTime)[0] ?? null, [games]);

  const color = colorIn(summary, name);
  const me = color && summary ? summary[color] : null;
  const them = color && summary ? summary[color === 'white' ? 'black' : 'white'] : null;

  const state = unknown
    ? 'Not on Lichess'
    : !status
      ? error
        ? 'Status unknown'
        : 'Checking'
      : status.playing
        ? 'Playing now'
        : status.online
          ? 'Online, not playing'
          : 'Offline';

  const profile = `https://lichess.org/@/${encodeURIComponent(name)}`;
  const sample = gameId !== null && isSampleId(gameId);

  const light: LightState = unknown || !status ? 'unknown' : status.playing ? 'playing' : status.online ? 'online' : 'offline';

  return (
    <section className="seat" aria-label="Right now">
      <p className="seat__state" role="status">
        <Light state={light} />
        {state}
      </p>
      <h2 className="seat__name" style={fitName(name, 15)}>
        {sample ? (
          name
        ) : (
          <a href={profile} target="_blank" rel="noopener noreferrer">
            {name}
          </a>
        )}
      </h2>

      {gameId ? (
        <>
          <p className="seat__line">
            {them && color ? (
              <>
                {me?.rating && `${me.rating}, with ${NAME[color]}, `}against <b>{them.name}</b>
                {them.rating ? `, ${them.rating}` : ''}
              </>
            ) : (
              'Lichess has not named the opponent yet.'
            )}
          </p>
          <p className="seat__meta">
            {summary?.kind ?? 'Game in progress'}
            {gameDetectedAt ? `, on for ${formatDuration(now - gameDetectedAt)}` : ''}
          </p>
        </>
      ) : (
        <>
          <p className="seat__line">
            {unknown
              ? 'No player has this name. Check the spelling, or that the account is still open.'
              : last
                ? `${RESULT[last.result]} the last one against ${last.opponent}${last.ratingDiff !== null ? `, ${formatSigned(last.ratingDiff)}` : ''}.`
                : gamesLoading
                  ? 'Fetching recent games.'
                  : 'No finished games found.'}
          </p>
          <p className="seat__meta">
            {last && `${timeAgo(last.endTime, now)}, ${speedLabel(last.speed).toLowerCase()} ${last.timeControl}. `}
            {status && !unknown && 'Leave this open and it lights up when the next game starts.'}
            {!status && !unknown && (error ?? 'Asking Lichess.')}
          </p>
        </>
      )}

      <div className="seat__foot">
        {gameId && !sample && (
          <a className="btn" href={`https://lichess.org/${gameId}`} target="_blank" rel="noopener noreferrer">
            Spectate on Lichess
          </a>
        )}
        {!gameId && last && !isSampleId(last.id) && (
          <a className="btn btn--quiet" href={`https://lichess.org/${last.id}`} target="_blank" rel="noopener noreferrer">
            Open that game
          </a>
        )}
        {alert}
      </div>
    </section>
  );
}
