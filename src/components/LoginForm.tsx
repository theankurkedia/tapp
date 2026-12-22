import React from 'react';
import { ArrowRight, CircleExclamationPoint } from 'lucide-react';
import { RealtimeContext } from '../context';
import { isValidRoom, saveRoomToUrl, saveUser, toRoomInput } from '../utils';
import Footer from './Footer';
import Header from './Header';
import InputField from './InputField';

// The error sits below the button, which is off-screen on short phones.
function scrollToError(element: HTMLElement | null) {
  element?.scrollIntoView({ block: 'nearest' });
}

function LoginForm({
  setLoggedIn,
  room,
  setRoom,
  user = '',
  setUser,
}: {
  room: string;
  user?: string;
  setRoom: (val: string) => void;
  setLoggedIn: (val: boolean) => void;
  setUser: (val: string) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const isMountedRef = React.useRef(false);
  const realtime = React.useContext(RealtimeContext);
  const [joiningInProgress, setJoiningInProgress] = React.useState(false);
  const [joinError, setJoinError] = React.useState('');

  React.useEffect(() => {
    inputRef.current?.focus();
  }, []);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const canJoin = Boolean(user) && isValidRoom(room) && !joiningInProgress;

  const loginUser = async () => {
    if (!canJoin) return;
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
    saveRoomToUrl(room);
  };

  return (
    <>
      <section className='field field-opponent field-soft join-top'>
        <div className='column'>
          <Header />
          <div className='join-copy'>
            <p className='label'>Two phones · One room</p>
            <h1 className='headline'>
              Push the line until the screen is yours.
            </h1>
            <p className='body'>
              Every tap moves it 2% towards your opponent. First to 100% wins.
            </p>
          </div>
        </div>
      </section>
      <section className='field field-local field-soft join-bottom'>
        <div className='boundary' />
        <div className='column'>
          <form
            className='join-form'
            onSubmit={(e) => {
              e.preventDefault();
              void loginUser();
            }}
          >
            <InputField
              label='Name'
              value={user}
              setValue={setUser}
              inputRef={inputRef}
              autoComplete='nickname'
              readOnly={joiningInProgress}
            />
            <InputField
              label='Room'
              value={room}
              setValue={(val) => setRoom(toRoomInput(val))}
              hint='4 digits'
              inputMode='numeric'
              autoComplete='off'
              readOnly={joiningInProgress}
              isCode
            />
            <p className='note'>Share the room number with your opponent.</p>
            <button type='submit' className='btn' disabled={!canJoin}>
              {joiningInProgress ? (
                'Joining…'
              ) : (
                <>
                  Join
                  <ArrowRight size={18} />
                </>
              )}
            </button>
            {joinError && (
              <p className='join-error' role='alert' ref={scrollToError}>
                <CircleExclamationPoint size={14} />
                {joinError}
              </p>
            )}
          </form>
          <Footer />
        </div>
      </section>
    </>
  );
}

export default React.memo(LoginForm);
