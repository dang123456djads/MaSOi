const express = require('express');
const http = require('http');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const { ROLES, byId } = require('./public/roles.js');
const { createEngine } = require('./game.js');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const app = express();
app.set('trust proxy', true); // để biết https khi chạy sau proxy của nhà cung cấp hosting
const server = http.createServer(app);
const io = new Server(server);

app.get('/', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'host.html')));
app.get('/play', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'play.html')));
app.use(express.static(PUBLIC_DIR));

// ---------- Địa chỉ mạng LAN cho mã QR ----------
function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if ((a.family !== 'IPv4' && a.family !== 4) || a.internal) continue;
      let score = 0;
      if (/^192\.168\./.test(a.address)) score += 3;
      else if (/^10\./.test(a.address)) score += 2;
      else if (/^172\.(1[6-9]|2\d|3[01])\./.test(a.address)) score += 1;
      if (/vethernet|virtual|vmware|vbox|hyper-v|wsl|docker|loopback/i.test(name)) score -= 5;
      if (/^169\.254\./.test(a.address)) score -= 10;
      out.push({ name, address: a.address, score });
    }
  }
  return out.sort((x, y) => y.score - x.score);
}

const isLocalHost = (host) => /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/i.test(host || '');

function baseUrls(req) {
  // Đang chạy trên web (Render, Railway…): dùng đúng tên miền mà quản trò đang mở.
  if (process.env.PUBLIC_URL) return [process.env.PUBLIC_URL.replace(/\/$/, '')];
  const host = req && req.get('host');
  if (host && !isLocalHost(host)) return [`${req.protocol}://${host}`];
  // Chạy trên máy: dùng IP mạng LAN để điện thoại cùng Wi-Fi quét được.
  const bases = lanAddresses().map((a) => `http://${a.address}:${PORT}`);
  bases.push(`http://localhost:${PORT}`);
  return bases;
}

app.get('/api/info', (req, res) => res.json({ bases: baseUrls(req) }));
app.get('/healthz', (req, res) => res.send('ok'));

app.get('/api/qr', async (req, res) => {
  const text = String(req.query.text || '');
  if (!text || text.length > 500) return res.status(400).end();
  try {
    const svg = await QRCode.toString(text, {
      type: 'svg', margin: 1, errorCorrectionLevel: 'M',
      color: { dark: '#14101c', light: '#ffffff' },
    });
    res.type('image/svg+xml').set('Cache-Control', 'no-store').send(svg);
  } catch (e) {
    res.status(500).end();
  }
});

// ---------- Phòng chơi ----------
/**
 * room = {
 *   code, hostToken, phase: 'lobby' | 'assigned', round, locked, touched,
 *   players: [{ id, token, name, role, alive, socketId, connected }]
 * }
 */
const rooms = new Map();
const engine = createEngine((room) => broadcast(room));

const randomToken = () => crypto.randomBytes(16).toString('hex');
const randomId = () => crypto.randomBytes(6).toString('hex');

function newCode() {
  let code;
  do { code = String(crypto.randomInt(1000, 10000)); } while (rooms.has(code));
  return code;
}

function cleanName(name) {
  return String(name || '').replace(/\s+/g, ' ').trim().slice(0, 20);
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function hostView(room) {
  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    locked: room.locked,
    players: room.players.map((p) => ({
      id: p.id, name: p.name, role: p.role, alive: p.alive, connected: p.connected,
    })),
    game: engine.hostGame(room),
  };
}

function playerView(room, p) {
  const role = p.role ? byId[p.role] : null;
  const extra = {};
  if (role && role.pack) {
    extra.pack = room.players
      .filter((o) => o !== p && o.role && byId[o.role].pack)
      .map((o) => ({ name: o.name, role: byId[o.role].name, alive: o.alive }));
  }
  if (p.role === 'tay-sai') {
    extra.wolves = room.players
      .filter((o) => o.role && byId[o.role].pack)
      .map((o) => ({ name: o.name, role: byId[o.role].name, alive: o.alive }));
  }
  if (p.role === 'hoi-kin') {
    extra.masons = room.players
      .filter((o) => o !== p && o.role === 'hoi-kin')
      .map((o) => ({ name: o.name, alive: o.alive }));
  }
  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    me: { id: p.id, name: p.name, role: p.role, alive: p.alive },
    extra,
    players: room.players.map((o) => ({
      id: o.id, name: o.name, alive: o.alive, connected: o.connected, hasRole: !!o.role,
      role: o === p ? o.role : engine.revealedRole(room, o),
    })),
    game: p.role ? engine.playerGame(room, p) : null,
  };
}

function broadcast(room) {
  room.touched = Date.now();
  io.to(`host:${room.code}`).emit('host:state', hostView(room));
  for (const p of room.players) {
    if (p.socketId) io.to(p.socketId).emit('player:state', playerView(room, p));
  }
}

function findHostRoom(socket) {
  const room = rooms.get(socket.data.hostCode);
  return room && room.hostToken === socket.data.hostToken ? room : null;
}

io.on('connection', (socket) => {
  // ----- Quản trò -----
  socket.on('host:create', (_, ack) => {
    const room = {
      code: newCode(), hostToken: randomToken(), phase: 'lobby', round: 0,
      locked: false, players: [], touched: Date.now(),
    };
    rooms.set(room.code, room);
    socket.data.hostCode = room.code;
    socket.data.hostToken = room.hostToken;
    socket.join(`host:${room.code}`);
    ack && ack({ ok: true, code: room.code, hostToken: room.hostToken });
    broadcast(room);
  });

  socket.on('host:resume', ({ code, hostToken } = {}, ack) => {
    const room = rooms.get(String(code));
    if (!room || room.hostToken !== hostToken) return ack && ack({ ok: false });
    socket.data.hostCode = room.code;
    socket.data.hostToken = room.hostToken;
    socket.join(`host:${room.code}`);
    ack && ack({ ok: true, code: room.code, hostToken: room.hostToken });
    broadcast(room);
  });

  socket.on('host:assign', ({ counts } = {}, ack) => {
    const room = findHostRoom(socket);
    if (!room) return ack && ack({ ok: false, error: 'Không tìm thấy phòng.' });
    const n = room.players.length;
    if (n < 1) return ack && ack({ ok: false, error: 'Chưa có người chơi nào.' });

    const deck = [];
    for (const r of ROLES) {
      const k = Math.max(0, Math.floor(Number(counts && counts[r.id]) || 0));
      if (r.max && k > r.max) return ack && ack({ ok: false, error: `${r.name} tối đa ${r.max}.` });
      for (let i = 0; i < k; i++) deck.push(r.id);
    }
    if (deck.length !== n) {
      return ack && ack({ ok: false, error: `Số vai (${deck.length}) phải bằng số người chơi (${n}).` });
    }
    engine.stop(room);
    shuffle(deck);
    room.players.forEach((p, i) => { p.role = deck[i]; p.alive = true; });
    room.phase = 'assigned';
    room.round += 1;
    broadcast(room);
    ack && ack({ ok: true });
  });

  socket.on('host:reset', (_, ack) => {
    const room = findHostRoom(socket);
    if (!room) return;
    engine.stop(room);
    room.players.forEach((p) => { p.role = null; p.alive = true; });
    room.phase = 'lobby';
    broadcast(room);
    ack && ack({ ok: true });
  });

  socket.on('host:kick', ({ id } = {}) => {
    const room = findHostRoom(socket);
    if (!room) return;
    const p = room.players.find((x) => x.id === id);
    if (!p) return;
    room.players = room.players.filter((x) => x !== p);
    if (p.socketId) io.to(p.socketId).emit('player:kicked');
    if (room.game) engine.recheck(room);
    else broadcast(room);
  });

  socket.on('host:toggleDead', ({ id } = {}) => {
    const room = findHostRoom(socket);
    if (!room) return;
    const p = room.players.find((x) => x.id === id);
    if (!p || room.game) return;
    p.alive = !p.alive;
    broadcast(room);
  });

  socket.on('host:start', ({ settings } = {}, ack) => {
    const room = findHostRoom(socket);
    if (!room) return ack && ack({ ok: false, error: 'Không tìm thấy phòng.' });
    if (room.phase !== 'assigned') return ack && ack({ ok: false, error: 'Hãy phân vai trước.' });
    if (room.players.some((p) => !p.role)) {
      return ack && ack({ ok: false, error: 'Có người vào sau chưa có vai – hãy phân vai lại.' });
    }
    engine.start(room, settings);
    ack && ack({ ok: true });
  });

  socket.on('host:skip', () => {
    const room = findHostRoom(socket);
    if (room) engine.skip(room);
  });

  socket.on('host:stop', () => {
    const room = findHostRoom(socket);
    if (!room) return;
    engine.stop(room);
    room.players.forEach((p) => { p.alive = true; });
    broadcast(room);
  });

  socket.on('host:lock', ({ locked } = {}) => {
    const room = findHostRoom(socket);
    if (!room) return;
    room.locked = !!locked;
    broadcast(room);
  });

  // ----- Người chơi -----
  socket.on('player:join', ({ code, name, token } = {}, ack) => {
    const room = rooms.get(String(code || '').trim());
    if (!room) return ack && ack({ ok: false, error: 'Phòng không tồn tại hoặc đã đóng.' });

    let p = token ? room.players.find((x) => x.token === token) : null;
    if (!p) {
      const nm = cleanName(name);
      if (!nm) return ack && ack({ ok: false, error: 'Hãy nhập tên của bạn.' });
      if (room.locked) return ack && ack({ ok: false, error: 'Phòng đã khoá, không nhận thêm người.' });
      if (room.players.some((x) => x.name.toLowerCase() === nm.toLowerCase())) {
        return ack && ack({ ok: false, error: 'Tên này đã có người dùng, hãy chọn tên khác.' });
      }
      p = { id: randomId(), token: randomToken(), name: nm, role: null, alive: true, socketId: null, connected: false };
      room.players.push(p);
    }
    // Ngắt kết nối cũ nếu người chơi mở ở tab khác
    if (p.socketId && p.socketId !== socket.id) {
      io.to(p.socketId).emit('player:replaced');
    }
    p.socketId = socket.id;
    p.connected = true;
    socket.data.playerCode = room.code;
    socket.data.playerId = p.id;
    ack && ack({ ok: true, token: p.token, name: p.name, code: room.code });
    broadcast(room);
  });

  socket.on('player:act', (data, ack) => {
    const room = rooms.get(socket.data.playerCode);
    const p = room && room.players.find((x) => x.id === socket.data.playerId);
    if (!p) return ack && ack({ ok: false, error: 'Bạn không còn trong phòng.' });
    const error = engine.act(room, p, data || {});
    ack && ack(error ? { ok: false, error } : { ok: true });
  });

  socket.on('player:leave', () => {
    const room = rooms.get(socket.data.playerCode);
    if (!room) return;
    room.players = room.players.filter((x) => x.id !== socket.data.playerId);
    socket.data.playerCode = null;
    if (room.game) engine.recheck(room);
    else broadcast(room);
  });

  socket.on('disconnect', () => {
    const room = rooms.get(socket.data.playerCode);
    if (!room) return;
    const p = room.players.find((x) => x.id === socket.data.playerId);
    if (p && p.socketId === socket.id) {
      p.connected = false;
      p.socketId = null;
      broadcast(room);
    }
  });
});

// Dọn phòng bỏ trống quá 12 tiếng
setInterval(() => {
  const cutoff = Date.now() - 12 * 3600 * 1000;
  for (const [code, room] of rooms) {
    if (room.touched < cutoff) { engine.stop(room); rooms.delete(code); }
  }
}, 3600 * 1000).unref();

server.listen(PORT, '0.0.0.0', () => {
  const bases = baseUrls(null);
  console.log('\n  🐺  MA SÓI đang chạy!\n');
  console.log(`  Quản trò mở trên máy này:  http://localhost:${PORT}`);
  if (bases.length > 1) console.log(`  Người chơi (cùng Wi-Fi):   ${bases[0]}/play`);
  console.log('\n  Nhấn Ctrl+C để tắt.\n');
});
