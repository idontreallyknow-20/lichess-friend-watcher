import { useEffect, useRef, useState } from 'react';
import { useTvFeed } from '../hooks/useTvFeed';
import type { Board } from '../scene/board3d';
import type { TvFeedGame, TvFeedPlayer } from '../types';

interface LiveBoardProps {
  onSelect: (name: string, square: HTMLElement) => void;
}

const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`;
};

/** The top game on Lichess TV, played out on a 3D board as it happens. Either player can be picked. */
export function LiveBoard({ onSelect }: LiveBoardProps) {
  const { game, error } = useTvFeed(true);
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<Board | null>(null);
  const shown = useRef<TvFeedGame | null>(null);
  const latest = useRef<TvFeedGame | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading');

  const show = (next: TvFeedGame | null) => {
    latest.current = next;
    if (!board.current || !next) return;
    const was = shown.current;
    shown.current = next;
    if (was?.id !== next.id) board.current.setUp(next.fen, next.orientation, next.lastMove);
    else if (was.fen !== next.fen) board.current.play(next.fen, next.lastMove);
  };

  useEffect(() => {
    let off = false;
    import('../scene/board3d')
      .then(({ createBoard }) => (off || !canvas.current ? null : createBoard(canvas.current)))
      .then((made) => {
        if (!made) return;
        if (off) return made.destroy();
        board.current = made;
        setState('ready');
        show(latest.current);
      })
      .catch(() => !off && setState('flat'));
    return () => {
      off = true;
      board.current?.destroy();
      board.current = null;
      shown.current = null;
    };
  }, []);

  useEffect(() => show(game), [game]);

  const near = game?.orientation ?? 'white';
  const far = near === 'white' ? 'black' : 'white';
  const toMove = game?.fen.split(' ')[1] === 'b' ? 'black' : 'white';
  return (
    <section className="live" data-state={state} aria-label="Top game on Lichess right now">
      <canvas ref={canvas} className="live__board" aria-hidden="true" />
      {game ? (
        <>
          <Player key={`${game.id}far`} side={far} player={game[far]} running={toMove === far} at={game.at} place="far" onSelect={onSelect} />
          <Player key={`${game.id}near`} side={near} player={game[near]} running={toMove === near} at={game.at} place="near" onSelect={onSelect} />
        </>
      ) : (
        <p className="live__wait" role="status">
          {error ? `No live game: ${error}` : 'Finding the top game on Lichess.'}
        </p>
      )}
    </section>
  );
}

interface PlayerProps {
  side: 'white' | 'black';
  player: TvFeedPlayer;
  running: boolean;
  at: number;
  place: 'near' | 'far';
  onSelect: (name: string, square: HTMLElement) => void;
}

function Player({ side, player, running, at, place, onSelect }: PlayerProps) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);
  const left = player.seconds - (running ? Math.max(0, now - at) / 1000 : 0);
  return (
    <div className={`live__player live__player--${place} square square--${side === 'white' ? 'light' : 'dark'}`}>
      <button onClick={(e) => onSelect(player.name, e.currentTarget.parentElement as HTMLElement)} disabled={player.name === 'Anonymous'}>
        <span className="live__name">
          {player.title && <b>{player.title}</b>} {player.name}
        </span>
        <span className="live__rating">{player.rating ?? ''}</span>
        <span className="visually-hidden">, playing {side === 'white' ? 'White' : 'Black'}. Watch.</span>
      </button>
      <span className="live__clock" data-running={running || undefined} data-low={left < 10 || undefined}>
        {clock(left)}
      </span>
    </div>
  );
}
