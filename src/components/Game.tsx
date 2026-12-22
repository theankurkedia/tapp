import React from 'react';
import { RealtimeContext } from '../context';
import { MessageType } from '../realtime';
import { GameDataType } from '../types';
import Result from './Result';
import ColorBlock from './ColorBlock';

const RULER_TICKS = [10, 20, 30, 40, 50, 60, 70, 80, 90];

function Game({
  gameData,
  resetGameData,
}: {
  gameData: GameDataType;
  resetGameData: () => void;
}) {
  const realtime = React.useContext(RealtimeContext);
  const [score, setScore] = React.useState(50);
  const [winner, setWinner] = React.useState<'opponent' | 'local' | null>();

  const tickOpponent = React.useCallback(() => {
    setScore((prevScore) => prevScore - 2);
  }, []);

  const reset = React.useCallback(() => {
    setScore(50);
    resetGameData();
    setWinner(null);
  }, [resetGameData]);

  const tickLocal = () => {
    if (score < 98) {
      realtime.send('scoreUpdated');
      setScore((prevScore) => prevScore + 2);
    } else {
      realtime.send('announceWinner');
      setWinner('local');
    }
  };

  React.useEffect(() => {
    const messageListener = ({ type }: { type: MessageType }) => {
      switch (type) {
        case 'scoreUpdated':
          tickOpponent();
          break;
        case 'announceWinner':
          setWinner('opponent');
          break;
        case 'resetGame':
          reset();
          break;
        default:
          break;
      }
    };
    const clearLastGame = () => {
      setScore(50);
      setWinner(null);
    };
    realtime.on('countdownStarted', clearLastGame);
    realtime.on('message', messageListener);
    return () => {
      realtime.off('countdownStarted', clearLastGame);
      realtime.off('message', messageListener);
    };
  }, [realtime, tickOpponent, reset]);

  const { room, localUser = '', opponentUser = 'Opponent' } = gameData;
  // Late messages can push the raw score below zero, which is not a valid height.
  const localPercent = Math.max(0, score);

  return (
    <div className='game'>
      <p className='sr-only' aria-live='polite'>
        {room && winner ? `You ${winner === 'local' ? 'won' : 'lost'}!` : ''}
      </p>
      {room && winner && (
        <Result
          reset={reset}
          winner={winner}
          room={room}
          localUser={localUser}
          opponentUser={opponentUser}
        />
      )}
      {room && !winner && (
        <>
          <ColorBlock
            side='opponent'
            percent={100 - localPercent}
            username={opponentUser}
          />
          <ColorBlock
            side='local'
            percent={localPercent}
            username={localUser}
            onTap={tickLocal}
          />
          <div className='ruler' aria-hidden='true'>
            {RULER_TICKS.map((tick) => (
              <span
                key={tick}
                className={tick === 50 ? 'tick tick-mid' : 'tick'}
                style={{ top: `${tick}%` }}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default React.memo(Game);
