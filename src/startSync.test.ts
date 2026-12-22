import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COUNTDOWN_MS, createStartSync, SyncMessage } from './startSync';

type Side = 'host' | 'guest';

function createPair({ toHost = 30, toGuest = 30 } = {}) {
  const delay = { host: toHost, guest: toGuest };
  const clock = { host: 900_000, guest: 0 };
  const visible = { host: true, guest: true };
  const starts: Record<Side, number[]> = { host: [], guest: [] };
  const countdowns: Record<Side, number[]> = { host: [], guest: [] };
  const cancels = { host: 0, guest: 0 };
  let shouldDrop: (to: Side, message: SyncMessage) => boolean = () => false;

  const create = (side: Side) => {
    const peer: Side = side === 'host' ? 'guest' : 'host';
    return createStartSync({
      isHost: side === 'host',
      now: () => performance.now() + clock[side],
      isVisible: () => visible[side],
      send: (message) => {
        if (shouldDrop(peer, message)) return;
        setTimeout(() => sides[peer].receive(message), delay[peer]);
      },
      onCountdown: (startsAt) => countdowns[side].push(startsAt - clock[side]),
      onStart: () => starts[side].push(performance.now()),
      onCancel: () => cancels[side]++,
    });
  };
  const sides = {} as Record<Side, ReturnType<typeof createStartSync>>;
  sides.host = create('host');
  sides.guest = create('guest');

  return {
    starts,
    countdowns,
    cancels,
    setVisible: (side: Side, value: boolean) => {
      visible[side] = value;
      sides[side].visibilityChanged();
    },
    dropWhen: (predicate: typeof shouldDrop) => {
      shouldDrop = predicate;
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'performance'],
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createStartSync', () => {
  it.each([
    [5, 5],
    [30, 30],
    [250, 250],
    [800, 800],
  ])(
    'should start both sides together when the delay is %dms and %dms',
    (toHost, toGuest) => {
      const pair = createPair({ toHost, toGuest });
      vi.advanceTimersByTime(20_000);

      expect(pair.starts.host).toHaveLength(1);
      expect(pair.starts.guest).toHaveLength(1);
      expect(
        Math.abs(pair.starts.host[0] - pair.starts.guest[0])
      ).toBeLessThanOrEqual(1);
    }
  );

  it('should begin the countdown within three round trips', () => {
    const pair = createPair({ toHost: 100, toGuest: 100 });
    vi.advanceTimersByTime(620);

    expect(pair.countdowns.host).toHaveLength(1);
    expect(pair.countdowns.guest).toHaveLength(1);
  });

  it('should be off by at most half the difference when delays are uneven', () => {
    const pair = createPair({ toHost: 20, toGuest: 120 });
    vi.advanceTimersByTime(12_000);

    expect(
      Math.abs(pair.starts.host[0] - pair.starts.guest[0])
    ).toBeLessThanOrEqual(51);
  });

  it('should show both sides the full countdown', () => {
    const pair = createPair();
    vi.advanceTimersByTime(250);

    for (const side of ['host', 'guest'] as const) {
      expect(pair.countdowns[side][0] - performance.now()).toBeGreaterThan(
        COUNTDOWN_MS - 100
      );
    }
  });

  it.each(['host', 'guest'] as const)(
    'should wait until the %s has the page open',
    (side) => {
      const pair = createPair();
      pair.setVisible(side, false);
      vi.advanceTimersByTime(20_000);
      expect(pair.starts).toEqual({ host: [], guest: [] });

      pair.setVisible(side, true);
      vi.advanceTimersByTime(12_000);
      expect(pair.starts.host).toHaveLength(1);
      expect(pair.starts.guest).toHaveLength(1);
    }
  );

  it.each(['host', 'guest'] as const)(
    'should cancel for both when the %s leaves the page during the countdown',
    (side) => {
      const pair = createPair();
      vi.advanceTimersByTime(3000);
      pair.setVisible(side, false);
      vi.advanceTimersByTime(10_000);

      expect(pair.cancels).toEqual({ host: 1, guest: 1 });
      expect(pair.starts).toEqual({ host: [], guest: [] });
    }
  );

  it.each(['host', 'guest'] as const)(
    'should leave nobody playing alone when the %s misses the ready signal',
    (side) => {
      const pair = createPair();
      let hasDropped = false;
      pair.dropWhen((to, message) => {
        if (hasDropped || to !== side || message.step !== 'armed') return false;
        hasDropped = true;
        return true;
      });
      vi.advanceTimersByTime(20_000);

      expect(pair.cancels).toEqual({ host: 1, guest: 1 });
      const [host, guest] = [pair.starts.host.at(-1), pair.starts.guest.at(-1)];
      expect(Math.abs(host! - guest!)).toBeLessThanOrEqual(1);
    }
  );

  it.each(['pong', 'propose', 'accept'] as const)(
    'should recover when a %s is lost',
    (step) => {
      const pair = createPair();
      let hasDropped = false;
      pair.dropWhen((_to, message) => {
        if (hasDropped || message.step !== step) return false;
        hasDropped = true;
        return true;
      });
      vi.advanceTimersByTime(15_000);

      expect(pair.starts.host).toHaveLength(1);
      expect(
        Math.abs(pair.starts.host[0] - pair.starts.guest[0])
      ).toBeLessThanOrEqual(1);
    }
  );
});
