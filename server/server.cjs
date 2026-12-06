const http = require('http');
const { WebSocketServer } = require('ws');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 8787);
const server = http.createServer((req, res) => {
  if (req.url === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: true, service: 'Yoru Cafe multiplayer', rooms: rooms.size })); }
  res.writeHead(200, { 'content-type': 'text/plain' }); res.end('Yoru Cafe multiplayer server');
});
const wss = new WebSocketServer({ server });
const rooms = new Map();
const clients = new Map();
const code = () => crypto.randomBytes(3).toString('hex').toUpperCase();
const send = (ws, data) => { if (ws.readyState === 1) ws.send(JSON.stringify(data)); };
const roomPlayers = (room) => [...room.players.values()].map((p) => ({ id: p.id, name: p.name, position: p.position }));
function broadcast(room, data, except = null) { for (const p of room.players.values()) if (p.ws !== except) send(p.ws, data); }
// Takes a player out of their room. The connection itself stays known, so it can join another one.
function leave(ws) {
  const p = clients.get(ws); if (!p?.roomId) return;
  const room = rooms.get(p.roomId); p.roomId = null; if (room) {
    room.players.delete(p.id);
    for (const [mode, lock] of room.craftLocks) {
      if (lock.playerId === p.id) {
        room.craftLocks.delete(mode);
        broadcast(room, { type: 'craftUnlocked', mode, playerId: p.id });
      }
    }
    if (!room.players.size) rooms.delete(room.id);
    else {
      if (room.hostId === p.id) { room.hostId = room.players.keys().next().value; broadcast(room, { type: 'hostChanged', hostId: room.hostId }); }
      broadcast(room, { type: 'playerLeft', playerId: p.id, players: roomPlayers(room) });
    }
  }
}
function disconnect(ws) { leave(ws); clients.delete(ws); }
// A computer that sleeps or loses its network never says goodbye. Ping everyone, and drop whoever
// has not answered by the next round, so their rooms do not linger.
const HEARTBEAT = Number(process.env.HEARTBEAT_MS) || 20000;
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) { disconnect(ws); ws.terminate(); continue; }
    ws.isAlive = false; ws.ping();
  }
}, HEARTBEAT);
wss.on('close', () => clearInterval(heartbeat));
wss.on('connection', (ws) => {
  const player = { id: crypto.randomUUID(), name: 'Barista', ws, roomId: null, position: { x: 214, y: 236, dir: 'down' } };
  clients.set(ws, player);
  ws.isAlive = true; ws.on('pong', () => { ws.isAlive = true; });
  ws.on('error', () => { /* 'close' follows */ });
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw.toString()); } catch { return; }
    player.name = String(m.playerName || player.name).trim().slice(0, 18) || 'Barista';
    const reply = (data) => send(ws, { ...data, requestId: m.requestId });
    if (m.type === 'listRooms') return reply({ type: 'roomList', rooms: [...rooms.values()].filter((r) => r.isPublic).map((r) => ({ id: r.id, players: r.players.size, maxPlayers: r.maxPlayers, host: r.players.get(r.hostId)?.name || 'Host' })) });
    if (m.type === 'createRoom') {
      if (player.roomId) leave(ws);
      let id; do { id = code(); } while (rooms.has(id));
      const room = { craftLocks: new Map(), id, isPublic: m.isPublic !== false, maxPlayers: Math.max(2, Math.min(8, Number(m.maxPlayers) || 4)), hostId: player.id, players: new Map(), state: null };
      rooms.set(id, room); room.players.set(player.id, player); player.roomId = id;
      return reply({ type: 'roomJoined', roomId: id, playerId: player.id, isHost: true, players: roomPlayers(room), state: room.state });
    }
    if (m.type === 'joinRoom') {
      const room = rooms.get(String(m.roomId || '').toUpperCase());
      if (!room) return reply({ type: 'error', error: 'Room not found.' });
      if (player.roomId === room.id) return reply({ type: 'roomJoined', roomId: room.id, playerId: player.id, isHost: room.hostId === player.id, players: roomPlayers(room), state: room.state });
      if (room.players.size >= room.maxPlayers) return reply({ type: 'error', error: 'That room is full.' });
      if (player.roomId) leave(ws);
      room.players.set(player.id, player); player.roomId = room.id;
      const joined = { type: 'roomJoined', roomId: room.id, playerId: player.id, isHost: false, players: roomPlayers(room), state: room.state };
      reply(joined); broadcast(room, { type: 'playerJoined', player: { id: player.id, name: player.name, position: player.position }, players: roomPlayers(room) }, ws); return;
    }
    const room = player.roomId && rooms.get(player.roomId);
    if (m.type === 'leaveRoom') { leave(ws); return; }
    if (!room) return;
    if (m.type === 'playerUpdate') {
      const pos = m.position || {}; player.position = { x: Number(pos.x) || 0, y: Number(pos.y) || 0, dir: ['up','down','left','right'].includes(pos.dir) ? pos.dir : 'down', carry: pos.carry || null };
      return broadcast(room, { type: 'playerUpdate', player: { id: player.id, name: player.name, position: player.position } }, ws);
    }
    if (m.type === 'chat') {
      const message = String(m.message || '').trim().slice(0, 240); if (!message) return;
      return broadcast(room, { type: 'chatMessage', playerId: player.id, name: player.name, message, at: Date.now() });
    }
    if (m.type === 'acquireCraft') {
      const mode = ['drink', 'boba', 'pastry'].includes(m.mode) ? m.mode : 'drink';
      const existing = room.craftLocks.get(mode);
      if (existing && existing.playerId !== player.id) {
        return reply({ type: 'error', error: mode === 'pastry' ? 'Another player is already making pastries.' : 'Another player is already making a drink.' });
      }
      room.craftLocks.set(mode, { playerId: player.id, name: player.name });
      broadcast(room, { type: 'craftLocked', mode, playerId: player.id, name: player.name });
      return reply({ type: 'craftLockAcquired', mode });
    }
    if (m.type === 'releaseCraft') {
      const mode = ['drink', 'boba', 'pastry'].includes(m.mode) ? m.mode : 'drink';
      const existing = room.craftLocks.get(mode);
      if (existing?.playerId === player.id) {
        room.craftLocks.delete(mode);
        broadcast(room, { type: 'craftUnlocked', mode, playerId: player.id });
      }
      return;
    }
    if (m.type === 'gameState') {
      room.state = m.state; return broadcast(room, { type: 'gameState', state: room.state }, ws);
    }
  });
  ws.on('close', () => disconnect(ws));
});
server.listen(PORT, '0.0.0.0', () => console.log(`Yoru Cafe multiplayer server listening on ${PORT}`));
