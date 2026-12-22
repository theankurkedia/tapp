import React from 'react';
import { Check, Copy, Loader, Share } from 'lucide-react';
import { COUNTDOWN_MS } from '../startSync';
import { getShareUrl } from '../utils';
import Header from './Header';

const COUNTDOWN_SECONDS = COUNTDOWN_MS / 1000;
const COPIED_MS = 1500;

function RoomActions({ room }: { room: string }) {
  const [copied, setCopied] = React.useState(false);
  const canShare = typeof navigator.share === 'function';
  const canCopy = typeof navigator.clipboard?.writeText === 'function';

  React.useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timeout);
  }, [copied]);

  const shareRoom = async () => {
    try {
      await navigator.share({
        // No separate text: some share targets merge it with the link, which breaks the link.
        title: `Join me on Tapp — room ${room}`,
        url: getShareUrl(room),
      });
    } catch (err) {
      const isCancelled = err instanceof Error && err.name === 'AbortError';
      if (!isCancelled) console.error('Failed to share room', err);
    }
  };

  const copyRoom = async () => {
    try {
      await navigator.clipboard.writeText(room);
      setCopied(true);
    } catch (err) {
      console.error('Failed to copy room', err);
    }
  };

  const CopyIcon = copied ? Check : Copy;

  return (
    <div className='actions'>
      {canShare && (
        <button type='button' className='btn' onClick={shareRoom}>
          <Share size={18} />
          Share code
        </button>
      )}
      {canCopy && (
        <button
          type='button'
          className={canShare ? 'btn btn-icon' : 'btn'}
          aria-label='Copy code'
          onClick={copyRoom}
        >
          <CopyIcon size={canShare ? 20 : 18} />
          {!canShare && 'Copy code'}
        </button>
      )}
      <span className='sr-only' aria-live='polite'>
        {copied ? 'Copied' : ''}
      </span>
    </div>
  );
}

function Lobby({
  room,
  localUser,
  opponentUser,
}: {
  room: string;
  localUser: string;
  opponentUser?: string;
}) {
  return (
    <>
      <section className='field half half-empty'>
        <div className='column'>
          <Header />
          <div className='room-code'>
            <h1 className='label'>Room number</h1>
            <p className='readout'>
              <span className='readout-digits'>{room}</span>
            </p>
            <p className='room-status'>
              <Loader size={16} className='spin' />
              <span aria-live='polite'>
                {opponentUser
                  ? `${opponentUser} is here. Getting ready…`
                  : 'Waiting for your opponent…'}
              </span>
            </p>
          </div>
          <p className='label half-label'>
            {`Opponent's half · ${opponentUser ? 'Taken' : 'Empty'}`}
          </p>
        </div>
      </section>
      <section className='field field-local half'>
        <div className='boundary boundary-ice' />
        <div className='column'>
          <ul className='roster'>
            <li className='row'>
              <span className='label'>You</span>
              <span className='player'>
                <span className='dot dot-local' />
                <span className='player-name'>{localUser}</span>
              </span>
            </li>
            <li className='row'>
              <span className='label'>Opponent</span>
              {opponentUser ? (
                <span className='player'>
                  <span className='dot dot-opponent' />
                  <span className='player-name'>{opponentUser}</span>
                </span>
              ) : (
                <span className='player roster-empty'>
                  <span className='dot dot-empty' />
                  Not joined yet
                </span>
              )}
            </li>
          </ul>
          <p className='note'>
            {opponentUser
              ? 'The countdown starts once you both have Tapp open.'
              : 'The 5-second countdown starts when they join.'}
          </p>
          <RoomActions room={room} />
        </div>
      </section>
    </>
  );
}

function Countdown({
  room,
  localUser,
  opponentUser,
  secondsLeft,
}: {
  room: string;
  localUser: string;
  opponentUser: string;
  secondsLeft: number;
}) {
  return (
    <>
      <section className='field field-opponent half countdown'>
        <div className='column'>
          <div className='countdown-head'>
            <p className='label player'>
              <span className='dot dot-opponent' />
              <span className='player-name'>{`${opponentUser} · Opponent`}</span>
            </p>
            <h1 className='subheadline'>
              {`${opponentUser} joined room ${room}.`}
            </h1>
          </div>
        </div>
      </section>
      <section className='field field-local half countdown'>
        <div className='boundary boundary-broken' />
        <div className='column'>
          <p className='countdown-hint'>
            Get your thumb ready. Tap only your half.
          </p>
          <div className='pips' aria-hidden='true'>
            {Array.from({ length: COUNTDOWN_SECONDS }, (_, index) => (
              <span
                key={index}
                className={
                  index >= COUNTDOWN_SECONDS - secondsLeft
                    ? 'pip pip-lit'
                    : 'pip'
                }
              />
            ))}
          </div>
          <div className='countdown-foot label'>
            <span className='player'>
              <span className='dot dot-local' />
              <span className='player-name'>{`${localUser} · You`}</span>
            </span>
            <span>50 / 50</span>
          </div>
        </div>
      </section>
      <div className='countdown countdown-center' aria-hidden='true'>
        <span className='label'>Starts in</span>
        <span key={secondsLeft} className='countdown-digit'>
          {secondsLeft}
        </span>
      </div>
    </>
  );
}

function Waiting({
  room,
  localUser = '',
  opponentUser,
  startsAt,
}: {
  room: string;
  localUser?: string;
  opponentUser?: string;
  startsAt?: number;
}) {
  const [secondsLeft, setSecondsLeft] = React.useState(COUNTDOWN_SECONDS);

  React.useLayoutEffect(() => {
    if (startsAt === undefined) return;
    let timeout: ReturnType<typeof setTimeout>;
    const tick = () => {
      const remaining = startsAt - performance.now();
      const seconds = Math.ceil(remaining / 1000);
      setSecondsLeft(Math.min(COUNTDOWN_SECONDS, Math.max(1, seconds)));
      if (seconds > 1) {
        timeout = setTimeout(tick, remaining - (seconds - 1) * 1000);
      }
    };
    tick();
    return () => clearTimeout(timeout);
  }, [startsAt]);

  const isCountingDown = opponentUser && startsAt !== undefined;

  return (
    <>
      <p className='sr-only' aria-live='polite'>
        {isCountingDown ? `Starts in ${secondsLeft}` : ''}
      </p>
      {isCountingDown ? (
        <Countdown
          room={room}
          localUser={localUser}
          opponentUser={opponentUser}
          secondsLeft={secondsLeft}
        />
      ) : (
        <Lobby room={room} localUser={localUser} opponentUser={opponentUser} />
      )}
    </>
  );
}

export default React.memo(Waiting);
