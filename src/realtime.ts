import {
  createClient,
  RealtimeChannel,
  SupabaseClient,
} from '@supabase/supabase-js';
import { UserType } from './types';

export type MessageType = 'scoreUpdated' | 'announceWinner' | 'resetGame';
export type StartGamePayload = { users: Array<UserType>; room: string };

type RealtimeEvents = {
  startGame: StartGamePayload;
  message: { type: MessageType };
};
type Listener<E extends keyof RealtimeEvents> = (
  payload: RealtimeEvents[E]
) => void;
type PresencePayload = { name: string; onlineAt: string };
type JoinResult = { error?: string };

const MAX_PLAYERS = 2;
const JOIN_TIMEOUT_MS = 10_000;
const MESSAGE_TYPES: ReadonlyArray<string> = [
  'scoreUpdated',
  'announceWinner',
  'resetGame',
];

let client: SupabaseClient | null = null;
let channel: RealtimeChannel | null = null;
let pendingSend: Promise<void> = Promise.resolve();
let leaving: Promise<void> = Promise.resolve();

const listeners: { [E in keyof RealtimeEvents]: Set<Listener<E>> } = {
  startGame: new Set(),
  message: new Set(),
};

function on<E extends keyof RealtimeEvents>(event: E, cb: Listener<E>) {
  listeners[event].add(cb);
}

function off<E extends keyof RealtimeEvents>(event: E, cb: Listener<E>) {
  listeners[event].delete(cb);
}

function emit<E extends keyof RealtimeEvents>(
  event: E,
  payload: RealtimeEvents[E]
) {
  listeners[event].forEach((cb) => cb(payload));
}

// Created lazily so a missing env var surfaces as a join error instead of crashing the app on load.
function getClient(): SupabaseClient {
  if (!client) {
    const url: string | undefined = import.meta.env.VITE_SUPABASE_URL;
    const key: string | undefined = import.meta.env.VITE_SUPABASE_ANON_KEY;
    if (!url || !key) {
      throw new Error(
        'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set'
      );
    }
    client = createClient(url, key);
  }
  return client;
}

// Ordered by join time so every client agrees on who the first two players are.
function getPlayers(ch: RealtimeChannel) {
  return Object.entries(ch.presenceState<PresencePayload>())
    .map(([name, metas]) => ({ name, onlineAt: metas[0]?.onlineAt ?? '' }))
    .sort(
      (a, b) =>
        a.onlineAt.localeCompare(b.onlineAt) || a.name.localeCompare(b.name)
    );
}

function toMessageType(payload: unknown): MessageType | null {
  const type = (payload as { type?: unknown } | null)?.type;
  return typeof type === 'string' && MESSAGE_TYPES.includes(type)
    ? (type as MessageType)
    : null;
}

function isSameName(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

async function removeAfterPendingSend(
  supabase: SupabaseClient,
  ch: RealtimeChannel
) {
  // Lets a just-sent 'resetGame' reach the opponent before the channel closes.
  await pendingSend;
  try {
    await supabase.removeChannel(ch);
  } catch (err) {
    console.error('Failed to leave room', err);
  }
}

function leaveRoom(): Promise<void> {
  const ch = channel;
  if (ch && client) {
    channel = null;
    leaving = removeAfterPendingSend(client, ch);
  }
  return leaving;
}

async function joinRoom(name: string, room: string): Promise<JoinResult> {
  // Also awaits a leave already in flight, so a rejoin never overlaps the old channel.
  await leaveRoom();

  let supabase: SupabaseClient;
  try {
    supabase = getClient();
  } catch (err) {
    return { error: (err as Error).message };
  }

  const ch = supabase.channel(`room:${room}`, {
    config: { presence: { key: name } },
  });
  channel = ch;

  return new Promise<JoinResult>((resolve) => {
    let phase: 'checking' | 'tracking' | 'joined' = 'checking';
    let settled = false;
    let started = false;
    let ownOnlineAt = '';

    const settle = (result: JoinResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const fail = (error: string) => {
      if (settled) return;
      settle({ error });
      if (channel === ch) channel = null;
      void supabase.removeChannel(ch);
    };

    const timer = setTimeout(
      () => fail('Timed out joining room'),
      JOIN_TIMEOUT_MS
    );

    const handleSync = () => {
      const players = getPlayers(ch);

      if (phase === 'checking') {
        if (players.some((p) => isSameName(p.name, name))) {
          fail('Username has already been taken');
          return;
        }
        if (players.length >= MAX_PLAYERS) {
          fail('Room is full');
          return;
        }
        phase = 'tracking';
        ownOnlineAt = new Date().toISOString();
        void ch.track({ name, onlineAt: ownOnlineAt });
        return;
      }

      if (phase === 'tracking') {
        const position = players.findIndex((p) => p.name === name);
        if (position === -1) return;
        // Two tabs with the same name share a presence key; only the earliest tracker keeps it.
        const metas = ch.presenceState<PresencePayload>()[name] ?? [];
        if (
          metas.length > 1 &&
          metas.some((m) => m.onlineAt.localeCompare(ownOnlineAt) < 0)
        ) {
          fail('Username has already been taken');
          return;
        }
        // Covers two players passing the 'checking' step at the same time.
        if (position >= MAX_PLAYERS) {
          fail('Room is full');
          return;
        }
        phase = 'joined';
        settle({});
      }

      const pairing = players.slice(0, MAX_PLAYERS);
      if (pairing.length < MAX_PLAYERS) {
        started = false;
      } else if (!started) {
        started = true;
        emit('startGame', {
          room,
          users: pairing.map((p) => ({ id: p.name, name: p.name, room })),
        });
      }
    };

    ch.on('presence', { event: 'sync' }, handleSync)
      .on('broadcast', { event: 'message' }, ({ payload }) => {
        const type = toMessageType(payload);
        if (type) emit('message', { type });
      })
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') return;
        if (phase !== 'joined') {
          fail(err?.message ?? `Could not join room (${status})`);
        } else if (status !== 'CLOSED') {
          console.error(`Realtime channel ${status}`, err);
        }
      });
  });
}

function send(type: MessageType) {
  const ch = channel;
  if (!ch) return;
  pendingSend = ch
    .send({ type: 'broadcast', event: 'message', payload: { type } })
    .then((res) => {
      if (res !== 'ok') console.error(`Failed to send ${type}: ${res}`);
    })
    .catch((err: unknown) => {
      console.error(`Failed to send ${type}`, err);
    });
}

export const realtime = { joinRoom, leaveRoom, send, on, off };
export type RealtimeApi = typeof realtime;
