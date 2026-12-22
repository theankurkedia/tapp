const ROOM_LENGTH = 4;

function saveUser(name: string) {
  if (window) {
    window.localStorage.setItem('user', name);
  }
}

function getUser() {
  if (window) {
    return window.localStorage.getItem('user')?.toString();
  }
  return '';
}

function isValidRoom(room: string) {
  return /^\d{4}$/.test(room);
}

function toRoomInput(value: string) {
  return value.replace(/\D/g, '').slice(0, ROOM_LENGTH);
}

function getInitialRoom() {
  const sharedRoom = new URLSearchParams(window.location.search).get('room');
  if (sharedRoom && isValidRoom(sharedRoom)) return sharedRoom;
  return Math.floor(1000 + Math.random() * 9000).toString();
}

function getShareUrl(room: string) {
  return `${window.location.origin}/?room=${room}`;
}

function saveRoomToUrl(room: string) {
  window.history.replaceState(window.history.state, '', getShareUrl(room));
}

export {
  saveUser,
  getUser,
  isValidRoom,
  toRoomInput,
  getInitialRoom,
  getShareUrl,
  saveRoomToUrl,
};
