import React from 'react';
import { Pointer } from 'lucide-react';

const POINTS_PER_TAP = 2;

type Tap = { id: number; point?: { x: number; y: number } };

function getTapsToWin(percent: number) {
  return Math.ceil((100 - percent) / POINTS_PER_TAP);
}

function OpponentTag({
  percent,
  username,
}: {
  percent: number;
  username: string;
}) {
  const taps = getTapsToWin(percent);
  return (
    <div className='column'>
      <div className='opponent-tag'>
        <div className='opponent-tag-row'>
          <span className='label player'>
            <span className='dot dot-opponent' />
            <span className='player-name'>{username}</span>
          </span>
          <span className='score'>{percent}%</span>
        </div>
        <p className='label opponent-taps'>
          {`${taps} ${taps === 1 ? 'tap' : 'taps'} to win`}
        </p>
      </div>
    </div>
  );
}

function LocalReadout({
  percent,
  username,
}: {
  percent: number;
  username: string;
}) {
  const taps = getTapsToWin(percent);
  return (
    <div className='column'>
      <div className='live-readout'>
        <p className='label'>Your screen</p>
        <p className='readout'>
          <span className='readout-digits'>{percent}</span>
          <span className='readout-unit'>%</span>
        </p>
        <p className='body'>
          {`${taps} more ${
            taps === 1 ? 'tap' : 'taps'
          } and the screen is yours.`}
        </p>
      </div>
      <div className='progress' aria-hidden='true'>
        <div className='progress-track'>
          <div className='progress-fill' style={{ width: `${percent}%` }} />
        </div>
        <div className='progress-scale label'>
          <span>0</span>
          <span>50</span>
          <span>100 · Win</span>
        </div>
      </div>
      <div className='tap-foot label'>
        <span className='player'>
          <span className='dot dot-local' />
          <span className='player-name'>{`${username} · You`}</span>
        </span>
        <span className='tap-hint' aria-hidden='true'>
          <Pointer size={16} />
          Tap your half
        </span>
      </div>
    </div>
  );
}

function TapTarget({ onTap }: { onTap: () => void }) {
  const [lastTap, setLastTap] = React.useState<Tap>();

  const registerTap = (point?: Tap['point']) => {
    setLastTap((prev) => ({ id: (prev?.id ?? 0) + 1, point }));
    onTap();
  };

  return (
    <>
      <button
        type='button'
        className='tap-target'
        aria-label='Tap your half'
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          const { left, top } = e.currentTarget.getBoundingClientRect();
          registerTap({ x: e.clientX - left, y: e.clientY - top });
        }}
        onKeyDown={(e) => {
          if (e.repeat && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
          }
        }}
        onClick={(e) => {
          // detail is 0 for keyboard and assistive tech; pointer clicks were counted on pointerdown.
          if (e.detail === 0) registerTap();
        }}
      >
        {lastTap?.point && (
          <span
            key={lastTap.id}
            className='tap-ring'
            style={{ left: lastTap.point.x, top: lastTap.point.y }}
          />
        )}
      </button>
      <div className='boundary'>
        {lastTap && <span key={lastTap.id} className='boundary-flash' />}
      </div>
    </>
  );
}

function ColorBlock({
  side,
  percent,
  username,
  onTap,
}: {
  side: 'opponent' | 'local';
  percent: number;
  username: string;
  onTap?: () => void;
}) {
  const Labels = side === 'local' ? LocalReadout : OpponentTag;
  return (
    <section
      className={`field field-live field-${side}`}
      style={{ height: `${percent}%` }}
    >
      {onTap && <TapTarget onTap={onTap} />}
      <div className='field-content'>
        <Labels percent={percent} username={username} />
      </div>
    </section>
  );
}

export default React.memo(ColorBlock);
