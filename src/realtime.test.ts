import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SyncMessage } from './startSync';

type Player = { name: string; onlineAt: string };
type Payload = { type?: string; matchId?: string; sync?: SyncMessage };

const fake = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient: fake.createClient }));

function createChannel() {
  const handlers: Record<string, (arg: { payload: Payload }) => void> = {};
  let onStatus: (status: string) => void = () => {};
  let players: Player[] = [];
  const channel = {
    state: 'joined',
    sent: [] as Payload[],
    track: vi.fn(async () => 'ok'),
    on: (type: string, _filter: unknown, cb: typeof handlers[string]) => {
      handlers[type] = cb;
      return channel;
    },
    subscribe: (cb: typeof onStatus) => {
      onStatus = cb;
      return channel;
    },
    presenceState: () => Object.fromEntries(players.map((p) => [p.name, [p]])),
    send: vi.fn(async ({ payload }: { payload: Payload }) => {
      channel.sent.push(payload);
      return 'ok';
    }),
  };
  return {
    channel,
    setStatus: (status: string) => onStatus(status),
    setPlayers: (next: Player[]) => {
      players = next;
      handlers.presence({ payload: {} });
    },
    receive: (payload: Payload) => handlers.broadcast({ payload }),
  };
}

const maya = { name: 'Maya', onlineAt: '2999-01-01T00:00:00.000Z' };
const events = {
  countdown: vi.fn(),
  cancelled: vi.fn(),
  left: vi.fn(),
  started: vi.fn(),
};

// Joins as the first player, who hosts, so the test plays the part of the guest.
async function joinAsHost() {
  const { realtime } = await import('./realtime');
  realtime.on('countdownStarted', events.countdown);
  realtime.on('countdownCancelled', events.cancelled);
  realtime.on('opponentLeft', events.left);
  realtime.on('gameStarted', events.started);
  const server = createChannel();
  fake.createClient.mockReturnValue({
    channel: () => server.channel,
    removeChannel: vi.fn(),
  });

  const joined = realtime.joinRoom('Ankur', '4821');
  await vi.advanceTimersByTimeAsync(0);
  server.setStatus('SUBSCRIBED');
  server.setPlayers([]);
  const [ankur] = server.channel.track.mock.calls[0] as unknown as [Player];
  server.setPlayers([ankur]);
  await joined;

  const matchId = `Ankur@${ankur.onlineAt}|Maya@${maya.onlineAt}`;
  const receive = (sync: SyncMessage) => server.receive({ matchId, sync });
  return {
    ...server,
    ankur,
    receive,
    startCountdown: () => {
      server.setPlayers([ankur, maya]);
      receive({
        step: 'propose',
        round: 1,
        hostStartsAt: performance.now() + 5000,
      });
    },
    startGame: () => {
      vi.advanceTimersByTime(4000);
      receive({ step: 'armed', round: 1 });
      vi.advanceTimersByTime(1000);
    },
  };
}

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'key');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('realtime', () => {
  it('should start the game only after the countdown and the ready signal', async () => {
    const room = await joinAsHost();
    room.startCountdown();
    expect(events.countdown).toHaveBeenCalledTimes(1);
    expect(events.started).not.toHaveBeenCalled();

    room.startGame();
    expect(events.started).toHaveBeenCalledTimes(1);
  });

  it('should announce the same player again when the connection returns', async () => {
    const room = await joinAsHost();
    room.setStatus('CHANNEL_ERROR');
    room.setStatus('SUBSCRIBED');

    expect(room.channel.track).toHaveBeenCalledTimes(2);
    expect(room.channel.track).toHaveBeenLastCalledWith(room.ankur);
  });

  it('should not say it is ready when its own connection is down', async () => {
    const room = await joinAsHost();
    room.startCountdown();
    room.channel.state = 'errored';
    room.startGame();

    const steps = room.channel.sent.map((payload) => payload.sync?.step);
    expect(steps).not.toContain('armed');
  });

  it('should cancel when the opponent leaves during the countdown', async () => {
    const room = await joinAsHost();
    room.startCountdown();
    room.setPlayers([room.ankur]);

    expect(events.left).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_000);
    expect(events.started).not.toHaveBeenCalled();
  });

  it('should cancel when the opponent disappears just after the start', async () => {
    const room = await joinAsHost();
    room.startCountdown();
    room.startGame();
    vi.advanceTimersByTime(1000);
    room.setPlayers([room.ankur]);

    expect(events.left).toHaveBeenCalledTimes(1);
  });

  it('should keep a running game when the opponent drops and comes back', async () => {
    const room = await joinAsHost();
    room.startCountdown();
    room.startGame();
    vi.advanceTimersByTime(4000);
    room.setPlayers([room.ankur]);
    room.setPlayers([room.ankur, maya]);

    expect(events.left).not.toHaveBeenCalled();
    expect(events.cancelled).not.toHaveBeenCalled();
    expect(events.countdown).toHaveBeenCalledTimes(1);
  });

  it('should ignore a third player while a match is on', async () => {
    const room = await joinAsHost();
    room.startCountdown();
    room.setPlayers([
      { name: 'Zoe', onlineAt: '2000-01-01T00:00:00.000Z' },
      room.ankur,
      maya,
    ]);

    expect(events.left).not.toHaveBeenCalled();
    expect(events.cancelled).not.toHaveBeenCalled();
  });

  it('should leave the game when the opponent has started over', async () => {
    const room = await joinAsHost();
    room.startCountdown();
    room.startGame();
    room.receive({ step: 'hello' });

    expect(events.cancelled).toHaveBeenCalledTimes(1);
  });
});
