export const COUNTDOWN_MS = 5000;

const SAMPLES = 5;
const SAMPLE_GAP_MS = 20;
const REPLY_TIMEOUT_MS = 1000;
const ARM_BEFORE_START_MS = 1500;
const MAX_LATE_START_MS = 100;
const SETTLE_MS = 3000;

export type SyncMessage =
  | { step: 'hello' }
  | { step: 'ping'; id: number }
  | { step: 'pong'; id: number; hostTime: number }
  | { step: 'propose'; round: number; hostStartsAt: number }
  | { step: 'accept'; round: number }
  | { step: 'armed'; round: number }
  | { step: 'abort'; round: number };

type Options = {
  isHost: boolean;
  send: (message: SyncMessage) => void;
  isVisible: () => boolean;
  onCountdown: (startsAt: number) => void;
  onStart: () => void;
  onCancel: () => void;
  now?: () => number;
};

type Round = {
  id: number;
  startsAt: number;
  status: 'proposed' | 'countdown' | 'started';
  isPeerArmed: boolean;
};

/**
 * Gets two players to start at the same moment. The guest estimates the host's
 * clock from ping round trips and proposes one start time; both count down to it.
 * Each side then starts only if the other confirmed it was ready just before,
 * otherwise the round is cancelled for both and a new one is negotiated.
 */
export function createStartSync({
  isHost,
  send,
  isVisible,
  onCountdown,
  onStart,
  onCancel,
  now = () => performance.now(),
}: Options) {
  let round: Round | null = null;
  let samples: Array<{ roundTrip: number; hostOffset: number }> = [];
  let lastPingId = 0;
  const pingsSentAt = new Map<number, number>();
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let armTimer: ReturnType<typeof setTimeout> | undefined;
  let startTimer: ReturnType<typeof setTimeout> | undefined;

  const clearTimers = () => {
    clearTimeout(retryTimer);
    clearTimeout(armTimer);
    clearTimeout(startTimer);
  };

  const sendPings = (remaining = SAMPLES) => {
    if (!isVisible()) return;
    lastPingId += 1;
    pingsSentAt.set(lastPingId, now());
    send({ step: 'ping', id: lastPingId });
    retryTimer =
      remaining > 1
        ? setTimeout(() => sendPings(remaining - 1), SAMPLE_GAP_MS)
        : setTimeout(sendPings, REPLY_TIMEOUT_MS);
  };

  const negotiate = () => {
    clearTimers();
    round = null;
    samples = [];
    pingsSentAt.clear();
    if (!isHost) sendPings();
  };

  const cancel = () => {
    const wasShown = round !== null && round.status !== 'proposed';
    negotiate();
    if (wasShown) onCancel();
  };

  const abort = () => {
    if (round) send({ step: 'abort', round: round.id });
    cancel();
  };

  const arm = () => {
    if (!round) return;
    if (!isVisible()) {
      abort();
      return;
    }
    send({ step: 'armed', round: round.id });
  };

  const start = () => {
    if (!round) return;
    const isLate = now() - round.startsAt > MAX_LATE_START_MS;
    if (!round.isPeerArmed || isLate || !isVisible()) {
      abort();
      return;
    }
    round.status = 'started';
    onStart();
  };

  const beginCountdown = (current: Round) => {
    clearTimers();
    current.status = 'countdown';
    round = current;
    const remaining = current.startsAt - now();
    armTimer = setTimeout(arm, remaining - ARM_BEFORE_START_MS);
    startTimer = setTimeout(start, remaining);
    onCountdown(current.startsAt);
  };

  const propose = () => {
    // The fastest round trip has the least room for error in the clock estimate.
    const best = samples.reduce((a, b) => (b.roundTrip < a.roundTrip ? b : a));
    const slowest = Math.max(...samples.map((s) => s.roundTrip));
    const startsAt = now() + COUNTDOWN_MS + slowest;
    round = {
      id: lastPingId,
      startsAt,
      status: 'proposed',
      isPeerArmed: false,
    };
    send({
      step: 'propose',
      round: round.id,
      hostStartsAt: startsAt + best.hostOffset,
    });
    retryTimer = setTimeout(abort, REPLY_TIMEOUT_MS + slowest);
  };

  const receive = (message: SyncMessage) => {
    switch (message.step) {
      // The peer has just begun negotiating, so any round it was part of is over.
      case 'hello':
        if (round) cancel();
        else negotiate();
        break;
      case 'ping':
        if (isHost && isVisible()) {
          send({ step: 'pong', id: message.id, hostTime: now() });
        }
        break;
      case 'pong': {
        const sentAt = pingsSentAt.get(message.id);
        if (round || sentAt === undefined) return;
        pingsSentAt.delete(message.id);
        const roundTrip = now() - sentAt;
        samples.push({
          roundTrip,
          hostOffset: message.hostTime - (sentAt + roundTrip / 2),
        });
        if (samples.length === SAMPLES) {
          clearTimeout(retryTimer);
          propose();
        }
        break;
      }
      case 'propose': {
        const hasTimeToArm =
          message.hostStartsAt - now() > ARM_BEFORE_START_MS * 2;
        if (!isHost || !isVisible() || !hasTimeToArm) return;
        send({ step: 'accept', round: message.round });
        beginCountdown({
          id: message.round,
          startsAt: message.hostStartsAt,
          status: 'countdown',
          isPeerArmed: false,
        });
        break;
      }
      case 'accept':
        if (round?.status === 'proposed' && round.id === message.round) {
          beginCountdown(round);
        }
        break;
      case 'armed':
        if (round?.id === message.round) round.isPeerArmed = true;
        break;
      case 'abort':
        if (round?.id === message.round) cancel();
        break;
    }
  };

  const visibilityChanged = () => {
    if (round?.status === 'started') return;
    if (!isVisible()) {
      if (round) abort();
      else clearTimers();
    } else if (!round) {
      if (isHost) send({ step: 'hello' });
      negotiate();
    }
  };

  send({ step: 'hello' });
  negotiate();

  return {
    receive,
    visibilityChanged,
    isUnderway: () =>
      round?.status === 'started' && now() - round.startsAt > SETTLE_MS,
    stop: clearTimers,
  };
}

export type StartSync = ReturnType<typeof createStartSync>;
