import { useMemo, type ReactNode } from 'react';
import type { LiveGameSummary } from '../api/lichess';
import { useNow } from '../hooks/useNow';
import type { GameColor, GameRecord, UserStatus } from '../types';
import { formatDuration, formatSigned, timeAgo } from '../utils/format';
import { fitName, isSampleId } from '../utils/names';
import { speedLabel } from '../utils/speeds';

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

function toneOf(color: GameColor) {
  return color === 'white' ? 'light' : 'dark';
}

/** Which colour a player has in a game, or null when the summary does not say. */
export function colorIn(summary: LiveGameSummary | null, name: string): GameColor | null {
  if (summary?.white.name.toLowerCase() === name.toLowerCase()) return 'white';
  if (summary?.black.name.toLowerCase() === name.toLowerCase()) return 'black';
  return null;
}

/** The table you are sitting at: your player on one square, the opponent on the other. */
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

  const mine = status?.playing
    ? `square--${color ? toneOf(color) : 'light'}`
    : status?.online
      ? 'square--light'
      : 'square--vacant';

  return (
    <section className="seat" aria-label="Right now">
      <div className={`seat__side square ${mine}`} style={{ viewTransitionName: 'seat' }}>
        <p className="seat__top" role="status">
          {status?.playing && <i className="flag" aria-hidden="true" />}
          {state}
        </p>
        <div>
          <h2 className="seat__name" style={fitName(name, 12.5)}>
            {sample ? (
              name
            ) : (
              <a href={profile} target="_blank" rel="noopener noreferrer">
                {name}
              </a>
            )}
          </h2>
          <p className="seat__meta">
            {unknown
              ? 'No player has this name. Check the spelling, or that the account is still open.'
              : me
                ? `${NAME[color as GameColor]}${me.rating ? `, rated ${me.rating}` : ''}`
                : status
                  ? status.playing
                    ? 'In a game'
                    : status.online
                      ? 'Between games. This page changes when the next one starts.'
                      : 'This page keeps checking, so you can leave it open.'
                  : (error ?? 'Asking Lichess.')}
          </p>
        </div>
        <div className="seat__foot">{alert}</div>
      </div>

      {gameId ? (
        <div className={`seat__side square square--${color ? toneOf(color === 'white' ? 'black' : 'white') : 'dark'}`}>
          <p className="seat__top">
            {summary?.kind ?? 'Game in progress'}
            <span className="seat__time">
              {gameDetectedAt ? `watched for ${formatDuration(now - gameDetectedAt)}` : 'just started watching'}
            </span>
          </p>
          <div>
            <p className="seat__name" style={fitName(them?.name ?? 'Opponent', 12.5)}>
              {them?.name ?? 'Opponent'}
            </p>
            <p className="seat__meta">
              {them && color
                ? `${NAME[color === 'white' ? 'black' : 'white']}${them.rating ? `, rated ${them.rating}` : ''}`
                : 'Lichess has not named the opponent yet.'}
            </p>
          </div>
          <div className="seat__foot">
            {sample ? (
              <p>With a real player, a button here opens the live board on lichess.org.</p>
            ) : (
              <a className="btn" href={`https://lichess.org/${gameId}`} target="_blank" rel="noopener noreferrer">
                Spectate on Lichess
              </a>
            )}
          </div>
        </div>
      ) : last ? (
        <div className={`seat__side square square--${toneOf(last.color)}`}>
          <p className="seat__top">
            Last game
            <span className="seat__time">{timeAgo(last.endTime, now)}</span>
          </p>
          <div>
            <p className="seat__name" style={fitName(`${RESULT[last.result]} as ${NAME[last.color]}`, 12.5)}>
              {RESULT[last.result]} as {NAME[last.color]}
            </p>
            <p className="seat__meta">
              Against {last.opponent}
              {last.opponentRating ? ` (${last.opponentRating})` : ''}, {speedLabel(last.speed).toLowerCase()}{' '}
              {last.timeControl}
              {last.ratingDiff !== null && `, ${formatSigned(last.ratingDiff)} rating`}
            </p>
          </div>
          <div className="seat__foot">
            <a className="btn" href={`https://lichess.org/${last.id}`} target="_blank" rel="noopener noreferrer">
              Open it on Lichess
            </a>
          </div>
        </div>
      ) : (
        <div className="seat__side square square--dark">
          <p className="seat__top">Last game</p>
          <p className="seat__meta">
            {gamesLoading ? 'Fetching recent games.' : unknown ? 'Nothing to show.' : 'No finished games found.'}
          </p>
          <div className="seat__foot" />
        </div>
      )}
    </section>
  );
}
