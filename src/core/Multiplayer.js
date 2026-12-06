const SERVER_URL = import.meta.env.VITE_YORU_SERVER || 'wss://yoru-cafe-multiplayer.onrender.com';
// Render's free plan sleeps when idle, and waking it can take about a minute.
const CONNECT_TIMEOUT = 70000;

class MultiplayerClient {
  constructor() {
    this.socket = null; this.playerId = null; this.playerName = localStorage.getItem('yoru-player-name') || 'Barista';
    this.roomId = null; this.isHost = false; this.roomPlayers = []; this.initialState = null; this.listeners = new Map(); this.pending = new Map(); this.seq = 0;
  }
  on(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type).add(fn); return () => this.listeners.get(type)?.delete(fn); }
  emit(type, data = {}) { (this.listeners.get(type) || []).forEach((fn) => fn(data)); }
  async connect(url = SERVER_URL) {
    if (this.socket?.readyState === WebSocket.OPEN) return true;
    if (this.connecting) return this.connecting;
    this.connecting = new Promise((resolve, reject) => {
      const ws = new WebSocket(url); this.socket = ws; this.cancelConnect = () => { clearTimeout(timer); reject(new Error('Cancelled.')); };
      const timer = setTimeout(() => { this.connecting = null; ws.close(); reject(new Error('Could not reach the Yoru Café server. Try again in a moment.')); }, CONNECT_TIMEOUT);
      ws.onopen = () => { clearTimeout(timer); this.connecting = null; resolve(true); this.emit('connected'); };
      ws.onerror = () => { clearTimeout(timer); if (this.socket === ws) this.connecting = null; reject(new Error(`Could not connect to ${url}. Check your internet connection and that the server is running.`)); };
      // a socket we already left must not touch the one in use now
      ws.onclose = () => { if (this.socket !== ws) return; clearTimeout(timer); this.connecting = null; reject(new Error('The connection closed.')); const inRoom = !!this.roomId; this.reset('The connection closed.'); this.emit('disconnected', { inRoom }); };
      ws.onmessage = (event) => { if (this.socket !== ws) return; let msg; try { msg = JSON.parse(event.data); } catch { return; } this.handle(msg); };
    });
    return this.connecting;
  }
  reset(reason) {
    this.socket = null; this.connecting = null; this.roomId = null; this.isHost = false; this.roomPlayers = []; this.initialState = null;
    this.pending.forEach((p) => p.reject(new Error(reason))); this.pending.clear();
  }
  handle(msg) {
    // an answer that arrives after we gave up on it would leave us in a room we cannot see
    if (msg.type === 'roomJoined' && !this.pending.has(msg.requestId)) { this.leave(); return; }
    if (msg.type === 'roomJoined') { this.roomId = msg.roomId; this.isHost = !!msg.isHost; this.playerId = msg.playerId; this.roomPlayers = msg.players || []; this.initialState = msg.state || null; }
    if (msg.type === 'hostChanged') this.isHost = msg.hostId === this.playerId;
    if (msg.requestId && this.pending.has(msg.requestId)) { const p = this.pending.get(msg.requestId); this.pending.delete(msg.requestId); msg.error ? p.reject(new Error(msg.error)) : p.resolve(msg); }
    this.emit(msg.type, msg);
  }
  request(type, data = {}) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return Promise.reject(new Error('Not connected to a server.'));
    const requestId = `r${++this.seq}`;
    return new Promise((resolve, reject) => { this.pending.set(requestId, { resolve, reject }); this.socket.send(JSON.stringify({ type, requestId, playerName: this.playerName, ...data })); setTimeout(() => { if (this.pending.has(requestId)) { this.pending.delete(requestId); reject(new Error('The server did not respond.')); } }, 7000); });
  }
  setName(name) { this.playerName = (name || '').trim().slice(0, 18) || 'Barista'; localStorage.setItem('yoru-player-name', this.playerName); }
  async createRoom({ isPublic = true, maxPlayers = 4 } = {}) { await this.connect(); return this.request('createRoom', { isPublic, maxPlayers }); }
  async joinRoom(roomId) { await this.connect(); return this.request('joinRoom', { roomId: String(roomId || '').trim().toUpperCase() }); }
  async listRooms() { await this.connect(); return this.request('listRooms'); }
  send(type, data = {}) { if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ type, playerName: this.playerName, ...data })); }
  updatePlayer(position) { this.send('playerUpdate', { position: { x: Math.round(position.x), y: Math.round(position.y), dir: position.dir, carry: position.carry || null } }); }
  sendChat(text) { const message = String(text || '').trim().slice(0, 240); if (message) this.send('chat', { message }); }
  async acquireCraft(mode) { if (!this.roomId) return true; await this.connect(); return this.request('acquireCraft', { mode }); }
  releaseCraft(mode) { if (this.roomId) this.send('releaseCraft', { mode }); }
  sendGameState(state) { this.send('gameState', { state }); }
  // One connection per room: closing it removes us on every version of the server.
  leave() {
    const ws = this.socket;
    if (!ws) return;
    this.cancelConnect?.(); this.reset('Left the room.');
    ws.close(); this.emit('left');
  }
}

export const Multiplayer = new MultiplayerClient();
