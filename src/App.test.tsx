import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

type Callback = (payload: unknown) => void;

const { realtime, emit } = vi.hoisted(() => {
  const listeners: Record<string, Set<(payload: unknown) => void>> = {
    opponentJoined: new Set(),
    opponentLeft: new Set(),
    countdownStarted: new Set(),
    countdownCancelled: new Set(),
    gameStarted: new Set(),
    message: new Set(),
  };
  return {
    realtime: {
      joinRoom: vi.fn(),
      leaveRoom: vi.fn(),
      send: vi.fn(),
      on: (event: string, cb: Callback) => listeners[event].add(cb),
      off: (event: string, cb: Callback) => listeners[event].delete(cb),
    },
    emit: (event: string, payload: unknown) =>
      listeners[event].forEach((cb) => cb(payload)),
  };
});

vi.mock('./realtime', () => ({ realtime }));

import App from './App';

const joinButton = () => screen.getByRole('button', { name: 'Join' });
const roomInput = () => screen.getByLabelText<HTMLInputElement>('Room');

async function join() {
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Ankur' },
  });
  fireEvent.change(roomInput(), { target: { value: '4821' } });
  await act(async () => {
    fireEvent.click(joinButton());
  });
}

const match = {
  room: '4821',
  users: ['Ankur', 'Maya'].map((name) => ({ id: name, name, room: '4821' })),
};

function startCountdown() {
  act(() => {
    emit('countdownStarted', { ...match, startsAt: performance.now() + 5000 });
  });
}

function startPlaying() {
  act(() => {
    emit('gameStarted', match);
  });
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

async function startGame() {
  render(<App />);
  await join();
  startCountdown();
  startPlaying();
}

function receive(type: string) {
  act(() => {
    emit('message', { type });
  });
}

// jsdom may lack PointerEvent, so a MouseEvent carries the coordinates.
function tap(init: MouseEventInit & { pointerType?: string } = {}) {
  const { pointerType = 'touch', ...mouseInit } = init;
  const event = new MouseEvent('pointerdown', { bubbles: true, ...mouseInit });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  fireEvent(screen.getByRole('button', { name: 'Tap your half' }), event);
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'performance'],
  });
  localStorage.clear();
  window.history.replaceState({}, '', '/');
  realtime.joinRoom.mockReset().mockResolvedValue({});
  realtime.leaveRoom.mockReset().mockResolvedValue(undefined);
  realtime.send.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, 'share');
});

describe('Join', () => {
  it('should keep Join disabled when the room has fewer than 4 digits', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Ankur' },
    });

    fireEvent.change(roomInput(), { target: { value: '482' } });
    expect(joinButton()).toBeDisabled();

    fireEvent.change(roomInput(), { target: { value: '4a8-2199' } });
    expect(roomInput()).toHaveValue('4821');
    expect(joinButton()).toBeEnabled();
  });

  it('should show the error when joining fails', async () => {
    realtime.joinRoom.mockResolvedValue({ error: 'Room is full' });
    render(<App />);
    await join();

    expect(realtime.joinRoom).toHaveBeenCalledWith('Ankur', '4821');
    expect(screen.getByRole('alert')).toHaveTextContent('Room is full');
    expect(joinButton()).toBeEnabled();
  });

  it('should lock the name and room while joining and unlock them on failure', async () => {
    let failJoin = () => {};
    realtime.joinRoom.mockReturnValue(
      new Promise((resolve) => {
        failJoin = () => resolve({ error: 'Room is full' });
      })
    );
    render(<App />);
    await join();

    expect(screen.getByLabelText('Name')).toHaveAttribute('readonly');
    expect(roomInput()).toHaveAttribute('readonly');

    await act(async () => failJoin());
    expect(screen.getByLabelText('Name')).not.toHaveAttribute('readonly');
    expect(roomInput()).not.toHaveAttribute('readonly');
  });

  it('should replace the room in the URL only when joining succeeds', async () => {
    window.history.replaceState({}, '', '/?room=1111');
    realtime.joinRoom.mockResolvedValueOnce({ error: 'Room is full' });
    render(<App />);

    await join();
    expect(window.location.search).toBe('?room=1111');

    await join();
    expect(window.location.search).toBe('?room=4821');
  });

  it('should prefill the room without joining when the link has a valid room', () => {
    window.history.replaceState({}, '', '/?room=0421');
    render(<App />);

    expect(roomInput()).toHaveValue('0421');
    expect(realtime.joinRoom).not.toHaveBeenCalled();
  });

  it.each(['42', '48211', '48a1', ''])(
    'should use a random 4-digit room when the link room is "%s"',
    (param) => {
      window.history.replaceState({}, '', `/?room=${param}`);
      render(<App />);

      expect(roomInput().value).toMatch(/^[1-9]\d{3}$/);
    }
  );
});

describe('Waiting', () => {
  it('should share a link containing the room when Share is tapped', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: share,
    });
    render(<App />);
    await join();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Share code' }));
    });

    expect(share).toHaveBeenCalledWith({
      title: 'Join me on Tapp — room 4821',
      url: `${window.location.origin}/?room=4821`,
    });
  });

  it('should count down but only start when both players are confirmed ready', async () => {
    render(<App />);
    await join();
    expect(screen.getByText('Waiting for your opponent…')).toBeInTheDocument();

    startCountdown();
    expect(screen.getByText('Maya joined room 4821.')).toBeInTheDocument();
    expect(screen.getByText('Starts in 5')).toBeInTheDocument();
    advance(2000);
    expect(screen.getByText('Starts in 3')).toBeInTheDocument();
    advance(3000);
    expect(screen.queryByRole('button', { name: 'Tap your half' })).toBeNull();
    startPlaying();

    expect(screen.queryByText('Maya joined room 4821.')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Tap your half' })
    ).toBeInTheDocument();
  });

  it('should show the countdown when it starts before the join resolves', async () => {
    realtime.joinRoom.mockImplementation(async () => {
      emit('countdownStarted', {
        ...match,
        startsAt: performance.now() + 5000,
      });
      return {};
    });
    render(<App />);
    await join();

    expect(screen.getByText('Maya joined room 4821.')).toBeInTheDocument();
  });
});

describe('Restarting', () => {
  it('should go back to Waiting when the countdown is cancelled', async () => {
    render(<App />);
    await join();
    startCountdown();
    act(() => emit('countdownCancelled', null));

    expect(
      screen.getByText('Maya is here. Getting ready…')
    ).toBeInTheDocument();
    expect(screen.queryByText('Starts in 5')).toBeNull();
  });

  it('should show the opponent before the countdown and clear them when they leave', async () => {
    render(<App />);
    await join();
    act(() => emit('opponentJoined', match));
    expect(
      screen.getByText('Maya is here. Getting ready…')
    ).toBeInTheDocument();
    expect(screen.queryByText('Not joined yet')).toBeNull();

    act(() => emit('opponentLeft', null));
    expect(screen.getByText('Waiting for your opponent…')).toBeInTheDocument();
    expect(screen.getByText('Not joined yet')).toBeInTheDocument();
  });

  it('should reset the score to 50 when a new countdown starts mid-game', async () => {
    await startGame();
    tap();
    startCountdown();
    expect(screen.getByText('Starts in 5')).toBeInTheDocument();
    startPlaying();

    expect(
      screen.getByText('50', { selector: '.readout-digits' })
    ).toBeVisible();
  });
});

describe('Playing', () => {
  it('should move the score from 50 to 52 and notify the opponent when tapped', async () => {
    await startGame();
    expect(
      screen.getByText('50', { selector: '.readout-digits' })
    ).toBeVisible();

    tap();

    expect(
      screen.getByText('52', { selector: '.readout-digits' })
    ).toBeVisible();
    expect(
      screen.getByText('24 more taps and the screen is yours.')
    ).toBeInTheDocument();
    expect(realtime.send).toHaveBeenCalledTimes(1);
    expect(realtime.send).toHaveBeenCalledWith('scoreUpdated');
  });

  it('should ignore the tap when a secondary mouse button is used', async () => {
    await startGame();
    tap({ pointerType: 'mouse', button: 2 });
    expect(realtime.send).not.toHaveBeenCalled();
  });

  it('should count a keyboard click once but block held-key repeats', async () => {
    await startGame();
    const target = screen.getByRole('button', { name: 'Tap your half' });

    fireEvent.click(target, { detail: 0 });
    expect(realtime.send).toHaveBeenCalledTimes(1);

    const wasAllowed = fireEvent.keyDown(target, {
      key: 'Enter',
      repeat: true,
    });
    expect(wasAllowed).toBe(false);
  });

  it('should not count a tap twice when the pointer click follows', async () => {
    await startGame();
    tap();
    fireEvent.click(screen.getByRole('button', { name: 'Tap your half' }), {
      detail: 1,
    });
    expect(realtime.send).toHaveBeenCalledTimes(1);
  });
});

describe('Result', () => {
  it("should show the opponent's name when the local player wins", async () => {
    await startGame();
    for (let i = 0; i < 25; i++) tap();

    expect(realtime.send).toHaveBeenLastCalledWith('announceWinner');
    expect(screen.getByRole('heading', { name: 'You won!' })).toBeVisible();
    expect(
      screen.getByText("You pushed the line to Maya's edge.")
    ).toBeInTheDocument();
  });

  it("should show the opponent's name when the opponent wins", async () => {
    await startGame();
    receive('announceWinner');

    expect(screen.getByRole('heading', { name: 'You lost!' })).toBeVisible();
    expect(
      screen.getByText('Maya pushed the line to your edge.')
    ).toBeInTheDocument();
  });

  it('should ignore Play again when it is clicked within 700ms of the result', async () => {
    await startGame();
    receive('announceWinner');
    const playAgain = screen.getByRole('button', { name: 'Play again' });

    fireEvent.click(playAgain);
    expect(realtime.send).not.toHaveBeenCalledWith('resetGame');
    expect(screen.getByRole('heading', { name: 'You lost!' })).toBeVisible();

    advance(700);
    fireEvent.click(playAgain);
    expect(realtime.send).toHaveBeenLastCalledWith('resetGame');
    expect(screen.queryByRole('heading', { name: 'You lost!' })).toBeNull();
  });

  it('should show Waiting, not the countdown, when the first player rejoins', async () => {
    await startGame();
    receive('announceWinner');
    advance(700);
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(realtime.send).toHaveBeenLastCalledWith('resetGame');

    await join();

    expect(screen.getByText('Waiting for your opponent…')).toBeInTheDocument();
    expect(screen.queryByText('Maya joined room 4821.')).toBeNull();
  });
});
