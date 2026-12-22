import React from 'react';
import { RealtimeContext } from '../context';
import { GameDataType, UserType } from '../types';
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
  const [room, setRoom] = React.useState(getInitialRoom);

  const gameListener = React.useCallback(
    (data: { users: Array<UserType>; room: string }) => {
      const otherUser: { name: string; room: string } = data.users.filter(
        (usr) => usr.name !== localUser
      )[0];
      setOpponentUser(otherUser?.name || 'Opponent');
      setTimeout(() => {
        setGameData({
          ...data,
          localUser,
          opponentUser: otherUser?.name || 'Opponent',
        });
      }, 5000);
    },
    [localUser, setGameData]
  );

  React.useEffect(() => {
    realtime.on('startGame', gameListener);
    return () => {
      realtime.off('startGame', gameListener);
    };
  }, [realtime, gameListener]);

  // Only on logout: 'startGame' can fire just before loggedIn becomes true.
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
