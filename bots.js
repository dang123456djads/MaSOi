// Thêm người chơi ảo vào phòng để chơi thử. Người ảo tự hành động ngẫu nhiên.
// Cách dùng: node bots.js <mã phòng> [số người] [địa chỉ server]
const { io } = require('socket.io-client');

const code = process.argv[2];
const count = Number(process.argv[3]) || 7;
const url = process.argv[4] || 'http://localhost:3000';
if (!code) {
  console.log('Cách dùng: node bots.js <mã phòng> [số người]');
  process.exit(1);
}

const NAMES = ['Ảo An', 'Ảo Bình', 'Ảo Chi', 'Ảo Dũng', 'Ảo Hà', 'Ảo Khoa', 'Ảo Linh',
  'Ảo Mai', 'Ảo Nam', 'Ảo Quân', 'Ảo Sơn', 'Ảo Thảo', 'Ảo Vy', 'Ảo Yến', 'Ảo Phúc'];
const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
const delay = () => 2000 + Math.random() * 5000;

function bot(name) {
  const s = io(url, { forceNew: true });
  let token = null;
  let lastRole = null;
  let handled = null; // bước đã hành động

  s.on('connect', () => {
    s.emit('player:join', token ? { code, token } : { code, name }, (res) => {
      if (!res || !res.ok) return console.log(`✗ ${name}: ${res && res.error}`);
      if (!token) console.log(`✓ ${name} đã vào phòng ${code}`);
      token = res.token;
    });
  });

  s.on('player:state', (st) => {
    if (st.me.role && st.me.role !== lastRole) console.log(`  ${name} nhận vai: ${st.me.role}`);
    lastRole = st.me.role;

    const g = st.game;
    const pr = g && g.prompt;
    if (!pr || pr.type === 'info') return;
    // Sói: đi theo lựa chọn của đồng bọn để cả bầy thống nhất
    let follow = null;
    if (pr.type === 'wolf') {
      // Theo con sói đầu tiên trong danh sách đã chọn (tránh hai bên đổi qua đổi lại)
      const first = pr.wolfVotes.find((w) => w.target);
      if (first && !first.me) follow = (st.players.find((p) => p.name === first.target) || {}).id;
      if (pr.choice && (!follow || pr.choice === follow)) return;
    }
    const key = `${g.step}:${pr.type}:${follow || ''}`;
    if (handled === key || pr.done || (pr.choice && pr.type !== 'wolf')) return;
    handled = key;

    setTimeout(() => {
      let data;
      if (pr.type === 'ghost') {
        data = { letter: rand(['A', 'B', 'C', 'Đ', 'H', 'M', 'T']) };
      } else if (pr.type === 'cupid') {
        const a = rand(pr.options);
        data = { pair: [a, rand(pr.options.filter((id) => id !== a))] };
      } else if (pr.type === 'witch') {
        const r = Math.random();
        if (pr.canHeal && r < 0.5) data = { heal: true };
        else if (pr.canPoison && r > 0.85) data = { poison: rand(pr.options) };
        else data = {};
      } else if (pr.type === 'vote') {
        data = { target: Math.random() < 0.1 ? 'skip' : rand(pr.options) };
      } else if (pr.type === 'hunter') {
        data = { target: Math.random() < 0.8 ? rand(pr.options) : null };
      } else {
        data = { target: follow || rand(pr.options) };
      }
      s.emit('player:act', data, (res) => {
        if (!res || !res.ok) { handled = null; return; }
        console.log(`  ${name} [${pr.type}] ${JSON.stringify(data)}`);
      });
    }, delay());
  });

  s.on('player:kicked', () => { console.log(`  ${name} bị mời ra`); s.disconnect(); });
}

for (let i = 0; i < count; i++) bot(NAMES[i] || `Ảo ${i + 1}`);
console.log('Nhấn Ctrl+C để rút toàn bộ người chơi ảo.');
