import React from 'react';
import { RealtimeContext } from '../context';
import { saveUser } from '../utils';
import InputField from './InputField';

function LoginForm({
  setLoggedIn,
  room,
  setRoom,
  user,
  setUser,
}: {
  room: string;
  user?: string;
  setRoom: (val: string) => void;
  setLoggedIn: (val: boolean) => void;
  setUser: (val: string) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const isMountedRef = React.useRef(false);
  const realtime = React.useContext(RealtimeContext);
  const [joiningInProgress, setJoiningInProgress] = React.useState(false);
  const [joinError, setJoinError] = React.useState('');

  React.useEffect(() => {
    if (inputRef && inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loginUser = async () => {
    if (!user || !room) return;
    setJoinError('');
    setJoiningInProgress(true);
    let error: string | undefined;
    try {
      ({ error } = await realtime.joinRoom(user, room));
    } catch (err) {
      error = err instanceof Error ? err.message : 'Could not join room';
    } finally {
      if (isMountedRef.current) setJoiningInProgress(false);
    }
    if (error) {
      if (isMountedRef.current) setJoinError(error);
      return;
    }
    setLoggedIn(true);
    saveUser(user);
  };

  const isButtonDisabled = !user || !room;
  return (
    <div className='login_wrapper glassmorphed'>
      <InputField
        label='Name'
        value={user}
        setValue={setUser}
        inputRef={inputRef}
      />
      <InputField label='Room' value={room} setValue={setRoom} />
      <button
        onClick={loginUser}
        className={`login-button button-ripple`}
        disabled={isButtonDisabled || joiningInProgress}
      >
        Join
      </button>
      {joinError && <div className='login-error'>{joinError}</div>}
    </div>
  );
}

export default React.memo(LoginForm);
