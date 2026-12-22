import React from 'react';
import { RealtimeContext } from '../context';
import { MatchPayload } from '../realtime';
import { GameDataType } from '../types';
import { getInitialRoom, getUser } from '../utils';
import LoginForm from './LoginForm';
import Waiting from './Waiting';

/**
 *
 * @returns Component showing either the waiting timer or the login form
 */
function DetailsOverlay({
  setGameData,
  isOverlayVisible,
  loggedIn,
  setLoggedIn,
}: {
  setGameData: (val: GameDataType) => void;
  isOverlayVisible: boolean;
  loggedIn: boolean;
  setLoggedIn: (val: boolean) => void;
}) {
  const realtime = React.useContext(RealtimeContext);
  const screenRef = React.useRef<HTMLElement>(null);
  const [localUser, setLocalUser] = React.useState(getUser);
  const [opponentUser, setOpponentUser] = React.useState<string>();
  const [startsAt, setStartsAt] = React.useState(0);
  const [room, setRoom] = React.useState(getInitialRoom);

  React.useEffect(() => {
    const getOpponent = (users: MatchPayload['users']) =>
      users.find((usr) => usr.name !== localUser)?.name || 'Opponent';

    const showCountdown = (data: MatchPayload & { startsAt: number }) => {
      setGameData({});
      setStartsAt(data.startsAt);
      setOpponentUser(getOpponent(data.users));
    };
    const showWaiting = () => {
      setGameData({});
      setOpponentUser(undefined);
    };
    const showGame = (data: MatchPayload) => {
      setGameData({
        ...data,
        localUser,
        opponentUser: getOpponent(data.users),
      });
    };

    realtime.on('countdownStarted', showCountdown);
    realtime.on('countdownCancelled', showWaiting);
    realtime.on('gameStarted', showGame);
    return () => {
      realtime.off('countdownStarted', showCountdown);
      realtime.off('countdownCancelled', showWaiting);
      realtime.off('gameStarted', showGame);
    };
  }, [realtime, localUser, setGameData]);

  // Only on logout: 'countdownStarted' can fire just before loggedIn becomes true.
  React.useEffect(() => {
    if (!loggedIn) setOpponentUser(undefined);
  }, [loggedIn]);

  React.useLayoutEffect(() => {
    if (screenRef.current) screenRef.current.scrollTop = 0;
  }, [loggedIn, opponentUser]);

  if (!isOverlayVisible) return null;

  return (
    <main className='screen' ref={screenRef}>
      {loggedIn ? (
        <Waiting
          room={room}
          localUser={localUser}
          opponentUser={opponentUser}
          startsAt={startsAt}
        />
      ) : (
        <LoginForm
          setLoggedIn={setLoggedIn}
          user={localUser}
          setUser={setLocalUser}
          room={room}
          setRoom={setRoom}
        />
      )}
    </main>
  );
}

export default React.memo(DetailsOverlay);
