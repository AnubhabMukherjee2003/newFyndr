import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import api from './api';

// Each focused chat view reconciles from the API on connect, change and resume.
// A change arriving during a read schedules one more read after it finishes.
export function watchChat(refresh: () => Promise<void>, peerId?: string, noticeUpdates = false, onMatchingChanged?: (peerId: string) => void) {
  let live = true;
  let foreground = AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
  let reading = false;
  let queued = false;
  const socket = io(api.baseUrl, {
    path: '/api/chat/socket.io',
    transports: ['websocket'],
    autoConnect: false,
    forceNew: true,
    reconnectionDelayMax: 60000,
    auth: callback => {
      void api.getToken().then(token => callback({token}), () => callback({}));
    },
  });

  async function reconcile() {
    if (!live || !foreground) return;
    if (reading) { queued = true; return; }
    reading = true;
    try {
      do {
        queued = false;
        await refresh();
      } while (live && foreground && queued);
    } finally {
      reading = false;
    }
  }
  function start() {
    void reconcile();
    socket.connect();
  }
  socket.on('connect', () => { void reconcile(); });
  socket.on('chat:changed', (event: {peerId: string}) => {
    if (!peerId || event.peerId === peerId) void reconcile();
  });
  if (noticeUpdates) socket.on('notice:changed', () => {void reconcile();});
  if (onMatchingChanged) socket.on('matching:changed', (event: {peerId:string}) => {if (event?.peerId) onMatchingChanged(event.peerId);});
  const noticeTimer = noticeUpdates ? setInterval(() => {if (socket.connected) void reconcile();}, 15000) : undefined;
  // Keep older deployments usable and recover an expired session through the
  // regular HTTP refresh flow before attempting a new socket handshake.
  const timer = setInterval(async () => {
    if (!live || !foreground || socket.connected) return;
    await reconcile();
    if (live && foreground && !socket.active) socket.connect();
  }, 6000);
  const subscription = AppState.addEventListener('change', state => {
    foreground = state === 'active';
    if (foreground) start();
    else socket.disconnect();
  });
  if (foreground) start();
  return Object.assign(() => {
    live = false;
    clearInterval(timer);
    clearInterval(noticeTimer);
    subscription.remove();
    socket.removeAllListeners();
    socket.disconnect();
  }, {refresh: reconcile});
}
