import React from 'react';
import { RotateCcw } from 'lucide-react';
import { RealtimeContext } from '../context';

const REMATCH_GUARD_MS = 700;

function ScoreRow({
  side,
  name,
  isWinner,
}: {
  side: 'opponent' | 'local';
  name: string;
  isWinner: boolean;
}) {
  return (
    <li className={`row ${isWinner ? 'row-winner' : 'row-loser'}`}>
      <span className='label player'>
        <span className={`dot dot-${side}`} />
        <span className='player-name'>{name}</span>
      </span>
      <span className='score'>{isWinner ? '100%' : '0%'}</span>
    </li>
  );
}

function Result({
  winner,
  reset,
  room,
  localUser,
  opponentUser,
}: {
  winner: 'opponent' | 'local';
  reset: () => void;
  room: string;
  localUser: string;
  opponentUser: string;
}) {
  const realtime = React.useContext(RealtimeContext);
  const [isArmed, setIsArmed] = React.useState(false);

  // This screen mounts under a tapping finger, so leftover taps must not start a rematch.
  React.useEffect(() => {
    const timer = setTimeout(() => setIsArmed(true), REMATCH_GUARD_MS);
    return () => clearTimeout(timer);
  }, []);

  const hasWon = winner === 'local';
  const localRow = (
    <ScoreRow
      key='local'
      side='local'
      name={`${localUser} · You`}
      isWinner={hasWon}
    />
  );
  const opponentRow = (
    <ScoreRow
      key='opponent'
      side='opponent'
      name={opponentUser}
      isWinner={!hasWon}
    />
  );

  return (
    <main
      className={`field field-${winner} result ${hasWon ? '' : 'result-lost'}`}
    >
      <div className='boundary' />
      <div className='result-scroll'>
        <div className='column'>
          <p className='label result-kicker'>{`Room ${room} · Result`}</p>
          <h1 className='title'>{`You ${hasWon ? 'won' : 'lost'}!`}</h1>
          <p className='label result-owner'>
            {hasWon ? 'Your screen' : `${opponentUser}'s screen`}
          </p>
          <p className='readout'>
            <span className='readout-digits'>100</span>
            <span className='readout-unit'>%</span>
          </p>
          <p className='body'>
            {hasWon
              ? `You pushed the line to ${opponentUser}'s edge.`
              : `${opponentUser} pushed the line to your edge.`}
          </p>
          <ul className='result-scores'>
            {hasWon ? [localRow, opponentRow] : [opponentRow, localRow]}
          </ul>
          <p className='note'>
            {`Play again sends you and ${opponentUser} back to Join.`}
          </p>
          <button
            type='button'
            className='btn'
            aria-disabled={!isArmed}
            onClick={() => {
              if (!isArmed) return;
              realtime.send('resetGame');
              reset();
            }}
          >
            <RotateCcw size={18} />
            Play again
          </button>
        </div>
      </div>
    </main>
  );
}

export default React.memo(Result);
