// Bộ máy quản trò tự động: đêm (gọi từng vai) → sáng → thảo luận → bỏ phiếu → kết quả → đêm ...
const crypto = require('crypto');
const { byId } = require('./public/roles.js');
const L = require('./lines.js');

const DEFAULTS = {
  nightSec: 30,      // thời gian cho mỗi vai ban đêm
  discussSec: 120,   // thời gian thảo luận ban ngày
  voteSec: 60,       // thời gian bỏ phiếu
  verdictSec: 12,    // thời gian hiện kết quả bỏ phiếu
  hunterSec: 30,     // thời gian Thợ Săn chọn người bắn
  revealOnDeath: true,
};

const pick = (arr) => arr[crypto.randomInt(0, arr.length)];
const fmtTime = (sec) => (sec % 60 === 0 ? `${sec / 60} phút` : `${sec} giây`);

// Thời gian chờ (giây) sau khi một vai chọn xong, để kịp đọc kết quả
const LINGER = { cupid: 3, doppel: 2, wolf: 3, wolf2: 3, vampire: 2, cult: 2, guard: 2, priest: 2, seer: 5, sorcerer: 5, witch: 2 };

function createEngine(onChange) {
  const timers = new Map();

  const R = (p) => byId[p.role];
  const living = (room) => room.players.filter((p) => p.role && p.alive);
  const get = (room, id) => room.players.find((p) => p.id === id);
  const isLiving = (room, id) => { const p = id && get(room, id); return !!(p && p.role && p.alive); };
  const withRole = (room, roleId) => living(room).filter((p) => p.role === roleId);
  const pack = (room) => living(room).filter((p) => R(p).pack);
  const nameOf = (room, id) => { const p = id && get(room, id); return p ? p.name : null; };
  const note = (room, p, text) => { (room.game.notes[p.id] = room.game.notes[p.id] || []).push({ day: room.game.day, text }); };

  function setPhase(room, phase, sec, narration) {
    const g = room.game;
    g.phase = phase;
    g.step += 1;
    g.deadline = sec ? Date.now() + sec * 1000 : null;
    if (narration !== undefined) { g.narration = narration.replace(/\s+/g, ' ').trim(); g.narrId = g.step; }
    clearTimeout(timers.get(room.code));
    if (sec) {
      const step = g.step;
      timers.set(room.code, setTimeout(() => {
        if (room.game && room.game.step === step) { onTimeout(room); onChange(room); }
      }, sec * 1000));
    }
  }

  // ---------- Bắt đầu / dừng ----------
  function start(room, settings = {}) {
    const s = { ...DEFAULTS };
    for (const k of ['nightSec', 'discussSec', 'voteSec']) {
      const v = Number(settings[k]);
      if (v >= 10 && v <= 900) s[k] = v;
    }
    if ('revealOnDeath' in settings) s.revealOnDeath = !!settings.revealOnDeath;
    room.players.forEach((p) => { p.alive = true; });
    room.game = {
      step: 0, day: 1, phase: null, deadline: null, settings: s,
      dealt: room.players.filter((p) => p.role).map((p) => p.role), // các vai được chia lúc đầu
      potions: { heal: true, poison: true }, sabotageUsed: false, lastGuard: null,
      seerLog: {}, sorcLog: {}, insomLog: {}, notes: {},
      announce: null, narration: '', narrId: 0,
      night: null, votes: {}, sabotage: null, lastVote: null, hunter: null, pendingDied: null, winner: null,
      lovers: null,            // [id, id] do Thần Tình Yêu ghép đêm 1
      cult: room.players.filter((p) => p.role === 'giao-chu').map((p) => p.id), // thành viên giáo phái
      elderHit: {},            // Già Làng đã bị cắn 1 lần
      princeUsed: {},          // Hoàng Tử đã được tha
      noVote: {},              // Kẻ Ngốc đã lộ vai → mất quyền vote
      revealed: {},            // người đã lộ vai công khai
      blessed: null, priestUsed: false,
      doppel: null,            // { by, target, done }
      cubRage: false,          // Sói Con vừa chết → đêm sau cắn 2
    };
    startNight(room);
    onChange(room);
  }

  function stop(room) {
    clearTimeout(timers.get(room.code));
    timers.delete(room.code);
    room.game = null;
  }

  // ---------- Đêm: gọi lần lượt từng vai ----------
  const NIGHT_STEPS = L.steps;

  // Thứ tự gọi, tính từ các vai được chia (vai đã chết vẫn được gọi giả để không ai đoán ra)
  function nightOrder(room) {
    const g = room.game;
    const has = (id) => g.dealt.includes(id);
    const order = [];
    if (g.day === 1 && has('than-tinh-yeu')) order.push('cupid');
    if (g.day === 1 && has('sao-chep')) order.push('doppel');
    if (g.dealt.some((r) => byId[r].pack)) order.push('wolf');
    if (g.cubRage) order.push('wolf2');
    if (has('ma-ca-rong')) order.push('vampire');
    if (has('giao-chu')) order.push('cult');
    if (has('bao-ve')) order.push('guard');
    if (has('muc-su')) order.push('priest');
    if (has('tien-tri') || has('tien-tri-tap-su')) order.push('seer');
    if (has('phap-su')) order.push('sorcerer');
    if (has('phu-thuy')) order.push('witch');
    return order;
  }

  // Người (còn sống) đang được gọi ở bước này
  function stepActors(room, step) {
    const g = room.game;
    switch (step) {
      case 'cupid': return withRole(room, 'than-tinh-yeu');
      case 'doppel': return g.doppel ? [] : withRole(room, 'sao-chep');
      case 'wolf': case 'wolf2': return pack(room);
      case 'vampire': return withRole(room, 'ma-ca-rong');
      case 'cult': return living(room).some((p) => !g.cult.includes(p.id)) ? withRole(room, 'giao-chu') : [];
      case 'guard': return withRole(room, 'bao-ve');
      case 'priest': return g.priestUsed ? [] : withRole(room, 'muc-su');
      case 'seer': return withRole(room, 'tien-tri');
      case 'sorcerer': return withRole(room, 'phap-su');
      case 'witch': return (g.potions.heal || g.potions.poison) ? withRole(room, 'phu-thuy') : [];
      default: return [];
    }
  }
  const STEP_ROLE = {
    cupid: (p) => p.role === 'than-tinh-yeu', doppel: (p) => p.role === 'sao-chep',
    wolf: (p) => R(p).pack, wolf2: (p) => R(p).pack, vampire: (p) => p.role === 'ma-ca-rong',
    cult: (p) => p.role === 'giao-chu', guard: (p) => p.role === 'bao-ve', priest: (p) => p.role === 'muc-su',
    seer: (p) => p.role === 'tien-tri', sorcerer: (p) => p.role === 'phap-su', witch: (p) => p.role === 'phu-thuy',
  };

  function startNight(room) {
    const g = room.game;
    g.night = {
      order: nightOrder(room), idx: -1, step: null, fake: false, done: false,
      guard: null, wolfVotes: {}, wolfTarget: null, wolfTarget2: null, seer: null, sorcerer: null,
      vampire: null, witch: null, ghostSent: false, ghost: null, visits: new Set(),
    };
    g.cubRage = false;
    nextNightStep(room, L.nightStart(g.day));
  }

  function nextNightStep(room, prefix) {
    const g = room.game;
    const n = g.night;
    n.idx += 1;
    if (n.idx >= n.order.length) {
      resolveNight(room, prefix);
      return;
    }
    const step = n.order[n.idx];
    const info = NIGHT_STEPS[step];
    n.step = step;
    n.done = false;
    n.wolfVotes = {};
    n.fake = stepActors(room, step).length === 0;
    g.announce = { title: `Đêm ${g.day}`, lines: [`${info.icon} ${L.calling(info.label)}`, L.othersSleep()] };
    const sec = n.fake ? 6 + crypto.randomInt(0, 6) : g.settings.nightSec;
    setPhase(room, 'night', sec, `${prefix} ${pick(info.wake)}`);
  }

  // Kết thúc bước hiện tại: chờ một chút (để người chơi kịp xem) rồi gọi vai tiếp theo
  function finishStep(room) {
    const g = room.game;
    const lingerSec = LINGER[g.night.step] || 2;
    g.night.done = true;
    g.deadline = Date.now() + lingerSec * 1000;
    g.step += 1;
    clearTimeout(timers.get(room.code));
    const step = g.step;
    timers.set(room.code, setTimeout(() => {
      if (room.game && room.game.step === step) { onTimeout(room); onChange(room); }
    }, lingerSec * 1000));
  }

  function endNightStep(room) {
    const g = room.game;
    const n = g.night;
    if (!n.fake && ((n.step === 'wolf' && n.wolfTarget === null) || (n.step === 'wolf2' && n.wolfTarget2 === null))) finalizeWolves(room);
    if (n.step === 'cupid' && !g.lovers && !n.fake) {
      // Thần Tình Yêu không chọn kịp → máy tự ghép ngẫu nhiên
      const pool = living(room).map((p) => p.id);
      if (pool.length >= 2) {
        const a = pick(pool);
        g.lovers = [a, pick(pool.filter((id) => id !== a))];
      }
    }
    nextNightStep(room, pick(NIGHT_STEPS[n.step].sleep));
  }

  // ---------- Sói ----------
  // Sói đã thống nhất chưa? (cả bầy cùng chọn 1 người, hoặc Trưởng Lão quyết khi cả bầy đã chọn)
  function wolvesAgreed(room) {
    const n = room.game.night;
    const wolves = pack(room);
    if (!wolves.length || !wolves.every((w) => isLiving(room, n.wolfVotes[w.id]))) return false;
    if (wolves.some((w) => w.role === 'soi-truong-lao')) return true;
    return new Set(wolves.map((w) => n.wolfVotes[w.id])).size === 1;
  }

  function wolfOptions(room) {
    const n = room.game.night;
    return living(room).filter((o) => !R(o).pack && !(n.step === 'wolf2' && o.id === n.wolfTarget)).map((o) => o.id);
  }

  function finalizeWolves(room) {
    const n = room.game.night;
    const wolves = pack(room);
    const allowed = new Set(wolfOptions(room));
    const elder = wolves.find((w) => w.role === 'soi-truong-lao' && allowed.has(n.wolfVotes[w.id]));
    let target = null;
    if (elder) {
      target = n.wolfVotes[elder.id];
    } else {
      const tally = {};
      wolves.forEach((w) => {
        const t = n.wolfVotes[w.id];
        if (allowed.has(t)) tally[t] = (tally[t] || 0) + 1;
      });
      const max = Math.max(0, ...Object.values(tally));
      const top = Object.keys(tally).filter((k) => tally[k] === max);
      if (top.length) target = pick(top);
      else if (wolves.length && allowed.size) target = pick([...allowed]); // không chọn ai → ngẫu nhiên
    }
    if (n.step === 'wolf2') n.wolfTarget2 = target || '';
    else n.wolfTarget = target || '';
    if (target) n.visits.add(target);
  }

  // ---------- Cặp Đôi ----------
  const loverOf = (room, p) => {
    const l = room.game && room.game.lovers;
    if (!l || !l.includes(p.id)) return null;
    return get(room, l[0] === p.id ? l[1] : l[0]) || null;
  };
  // Cặp Đôi khác phe → thành phe riêng
  const loversMixed = (room) => {
    const l = room.game && room.game.lovers;
    if (!l) return false;
    const [a, b] = l.map((id) => get(room, id));
    return !!(a && b && R(a).team !== R(b).team);
  };
  const teamOf = (room, p) => (loverOf(room, p) && loversMixed(room) ? 'love' : R(p).team);

  // ---------- Hết đêm ----------
  function resolveNight(room, prefix) {
    const g = room.game;
    const n = g.night;
    const deaths = [];
    const healed = n.witch && n.witch.heal;
    const bless = (id) => { if (g.blessed && g.blessed === id) { g.blessed = null; return true; } return false; };

    for (const t of [n.wolfTarget, n.wolfTarget2]) {
      if (!isLiving(room, t)) continue;
      const tp = get(room, t);
      if (t === n.wolfTarget && healed) continue;
      if (t === n.guard) continue;
      if (tp.role === 'ma-ca-rong') continue;                      // sói không cắn chết được Ma Cà Rồng
      if (tp.role === 'gia-lang' && !g.elderHit[t]) { g.elderHit[t] = true; continue; }
      if (tp.role === 'bi-nguyen') {
        tp.role = 'ma-soi';
        note(room, tp, '🐺 Bạn bị sói cắn và đã hóa thành Ma Sói! Từ giờ bạn thuộc bầy sói.');
        continue;
      }
      if (bless(t)) continue;
      deaths.push({ id: t, reason: 'night' });
    }
    if (isLiving(room, n.vampire) && n.vampire !== n.guard && !bless(n.vampire)) {
      deaths.push({ id: n.vampire, reason: 'bite' });
    }
    if (n.witch && isLiving(room, n.witch.poison) && !bless(n.witch.poison)) {
      deaths.push({ id: n.witch.poison, reason: 'night' });
    }
    g.lastGuard = n.guard;
    const died = kill(room, deaths);

    // Lão Mất Ngủ: biết đêm qua có ai ghé mình không
    withRole(room, 'lao-mat-ngu').forEach((p) => {
      (g.insomLog[p.id] = g.insomLog[p.id] || []).push({ day: g.day, visited: n.visits.has(p.id) });
    });

    const lines = died.length ? died.map((d) => deathLine(room, d)) : [L.peacefulNight()];
    if (n.ghost) lines.push(L.ghostLine(n.ghost));
    g.announce = { title: `Ngày ${g.day}`, lines };
    let narr = `${prefix || ''} ${L.dawn(died.map((d) => d.p.name))}`;
    if (n.ghost) narr += ` ${L.ghostSay(n.ghost)}`;
    afterDeaths(room, died, 'day', narr);
  }

  // ---------- Chết ----------
  // entries: [{ id, reason }]
  function kill(room, entries) {
    const g = room.game;
    const out = [];
    const queue = entries.map((e) => (typeof e === 'string' ? { id: e, reason: 'night' } : { ...e }));
    while (queue.length) {
      const { id, reason } = queue.shift();
      const p = get(room, id);
      if (!p || !p.role || !p.alive) continue;
      p.alive = false;
      out.push({ p, reason, role: p.role });
      const lover = loverOf(room, p);
      if (lover && lover.alive) queue.push({ id: lover.id, reason: 'love' });
    }
    // Hiệu ứng sau khi chết
    for (const d of out) {
      if (d.role === 'soi-con') g.cubRage = true;
      const dp = g.doppel;
      if (dp && !dp.done && dp.target === d.p.id) {
        const by = get(room, dp.by);
        dp.done = true;
        if (by && by.alive) {
          by.role = d.role;
          if (d.role === 'giao-chu' && !g.cult.includes(by.id)) g.cult.push(by.id);
          note(room, by, `🪞 ${d.p.name} đã chết. Bạn nhận vai ${byId[d.role].name} (${teamName(d.role)}).`);
        }
      }
    }
    if (out.some((d) => d.role === 'tien-tri') && !withRole(room, 'tien-tri').length) {
      const ap = withRole(room, 'tien-tri-tap-su')[0];
      if (ap) {
        ap.role = 'tien-tri';
        note(room, ap, '🔮 Tiên Tri đã chết. Bạn nối nghiệp và trở thành Tiên Tri mới!');
      }
    }
    return out;
  }
  const teamName = (roleId) => ({ wolf: 'phe Sói', village: 'phe Dân', vampire: 'phe Ma Cà Rồng', cult: 'phe Giáo Phái', tanner: 'phe Một Mình' }[byId[roleId].team]);

  function deathLine(room, d) {
    const l = room.game.settings.revealOnDeath ? `${d.p.name} (${byId[d.role].name})` : d.p.name;
    return (L.death[d.reason] || L.death.night)(l);
  }

  function afterDeaths(room, died, next, narr) {
    const g = room.game;
    // Thợ Săn được bắn trước khi xét thắng thua (phát bắn có thể đổi kết quả)
    const h = died.find((d) => d.role === 'tho-san');
    if (h && living(room).length > 0 && instantWinner(room) !== 'village') {
      g.hunter = { id: h.p.id, next };
      setPhase(room, 'hunter', g.settings.hunterSec, `${narr} ${L.hunterCall(h.p.name)}`);
      return;
    }
    if (checkWin(room, narr)) return;
    goNext(room, next, narr);
  }

  function goNext(room, next, narr) {
    const g = room.game;
    if (next === 'day') {
      setPhase(room, 'day', g.settings.discussSec, `${narr} ${L.discuss(fmtTime(g.settings.discussSec))}`);
    } else {
      g.day += 1;
      startNight(room);
    }
  }

  function hunterShoot(room, target) {
    const g = room.game;
    const h = g.hunter;
    g.hunter = null;
    const died = target && isLiving(room, target) ? kill(room, [{ id: target, reason: 'shot' }]) : [];
    const lines = died.length ? died.map((d) => deathLine(room, d)) : [L.hunterNoShot()];
    g.announce = { title: g.announce.title, lines: [...g.announce.lines, ...lines] };
    const narr = L.hunterShot(died.map((d) => d.p.name));
    afterDeaths(room, died, h.next, narr);
  }

  // ---------- Thắng thua ----------
  function instantWinner(room) {
    const g = room.game;
    const a = living(room);
    const leader = a.find((p) => p.role === 'giao-chu');
    if (leader && a.every((p) => g.cult.includes(p.id))) return 'cult';
    if (a.length === 2 && loversMixed(room) && a.every((p) => loverOf(room, p))) return 'love';
    const vamp = a.some((p) => p.role === 'ma-ca-rong');
    if (vamp && a.length <= 2) return 'vampire';
    if (vamp) return null;
    const wolfSide = a.filter((p) => R(p).team === 'wolf').length;
    if (!a.some((p) => R(p).pack)) return 'village';
    if (wolfSide >= a.length - wolfSide) return 'wolf';
    return null;
  }

  function endGame(room, winner, narr) {
    const g = room.game;
    g.winner = winner;
    g.announce = { title: L.winTitle(winner), lines: g.announce ? g.announce.lines : [] };
    clearTimeout(timers.get(room.code));
    setPhase(room, 'over', 0, `${narr || ''} ${L.winSay(winner)}`);
  }

  function checkWin(room, narr) {
    const w = instantWinner(room);
    if (!w) return false;
    endGame(room, w, narr);
    return true;
  }

  // ---------- Ngày & bỏ phiếu ----------
  function startVote(room) {
    const g = room.game;
    g.votes = {};
    g.sabotage = null;
    setPhase(room, 'vote', g.settings.voteSec, L.voteStart());
    maybeEndVote(room);
  }

  // Người còn sống và còn quyền vote (Kẻ Ngốc đã lộ vai thì mất quyền)
  const voters = (room) => living(room).filter((p) => !room.game.noVote[p.id]);

  function maybeEndVote(room) {
    const g = room.game;
    if (g.phase === 'vote' && voters(room).every((p) => g.votes[p.id])) endVote(room);
  }

  function endVote(room) {
    const g = room.game;
    const a = voters(room);
    let sabotaged = false;
    if (g.sabotage) {
      const s = get(room, g.sabotage.by);
      if (s && s.alive && isLiving(room, g.sabotage.victim) && !g.noVote[g.sabotage.victim]) {
        g.votes[g.sabotage.victim] = g.votes[s.id] || 'skip';
        sabotaged = true;
      }
      g.sabotageUsed = true;
    }
    const tally = {};
    const list = a.map((p) => {
      const t = g.votes[p.id] || 'skip';
      const w = p.role === 'thi-truong' ? 2 : 1;
      if (t !== 'skip' && isLiving(room, t)) tally[t] = (tally[t] || 0) + w;
      return { from: p.name, to: t === 'skip' ? null : nameOf(room, t), weight: w };
    });
    const max = Math.max(0, ...Object.values(tally));
    const top = Object.keys(tally).filter((k) => tally[k] === max);
    let died = [];
    let lines;
    let narr;
    let tannerWin = false;
    if (max > 0 && top.length === 1) {
      const tp = get(room, top[0]);
      if (tp.role === 'hoang-tu' && !g.princeUsed[tp.id]) {
        g.princeUsed[tp.id] = true;
        g.revealed[tp.id] = true;
        lines = [L.princeSaved(tp.name)];
        narr = L.princeSay(tp.name);
      } else if (tp.role === 'ke-ngoc' && !g.noVote[tp.id]) {
        g.noVote[tp.id] = true;
        g.revealed[tp.id] = true;
        lines = [L.idiotSaved(tp.name)];
        narr = L.idiotSay(tp.name);
      } else {
        died = kill(room, [{ id: tp.id, reason: 'vote' }]);
        lines = died.map((d) => deathLine(room, d));
        narr = L.hanged(died[0].p.name, died.slice(1).map((d) => d.p.name));
        tannerWin = died[0].role === 'chan-doi';
      }
    } else {
      lines = [max > 0 ? L.voteTie() : L.voteNone()];
      narr = lines[0].replace(/^\S+\s/, '');
    }
    if (sabotaged) lines.push(L.sabotaged());
    g.lastVote = {
      day: g.day,
      list,
      tally: Object.entries(tally).map(([id, count]) => ({ name: nameOf(room, id), count })).sort((x, y) => y.count - x.count),
    };
    g.announce = { title: L.voteTitle(g.day), lines };
    g.pendingDied = died;
    if (tannerWin) { endGame(room, 'tanner', narr); return; }
    if (!died.some((d) => d.role === 'tho-san') && checkWin(room, narr)) return;
    setPhase(room, 'verdict', g.settings.verdictSec, narr);
  }

  // ---------- Hết giờ / bỏ qua ----------
  function onTimeout(room) {
    const g = room.game;
    if (!g) return;
    switch (g.phase) {
      case 'night': endNightStep(room); break;
      case 'day': startVote(room); break;
      case 'vote': endVote(room); break;
      case 'verdict': afterDeaths(room, g.pendingDied || [], 'night', ''); break;
      case 'hunter': hunterShoot(room, null); break;
      default: break;
    }
  }

  function skip(room) {
    if (!room.game || room.game.phase === 'over') return;
    onTimeout(room);
    onChange(room);
  }

  // Gọi khi có người bị mời ra giữa ván
  function recheck(room) {
    const g = room.game;
    if (!g || g.phase === 'over') return;
    if (g.phase === 'hunter' && !get(room, g.hunter.id)) hunterShoot(room, null);
    else if (!checkWin(room, '')) {
      const n = g.night;
      if (g.phase === 'night' && (n.step === 'wolf' || n.step === 'wolf2') && !n.done && wolvesAgreed(room)) {
        finalizeWolves(room);
        finishStep(room);
      }
      maybeEndVote(room);
    }
    onChange(room);
  }

  // ---------- Hành động của người chơi ----------
  function act(room, p, d = {}) {
    const g = room.game;
    if (!g || !p.role) return 'Bạn không thể hành động lúc này.';
    const t = d.target;

    if (g.phase === 'hunter') {
      if (!g.hunter || g.hunter.id !== p.id) return 'Chưa đến lượt bạn.';
      if (t && (!isLiving(room, t) || t === p.id)) return 'Không thể bắn người này.';
      hunterShoot(room, t || null);
      onChange(room);
      return null;
    }

    // Hồn Ma (đã chết) gửi 1 chữ cái trong đêm
    if (!p.alive && p.role === 'hon-ma' && g.phase === 'night' && 'letter' in d) {
      const n = g.night;
      if (n.ghostSent) return 'Đêm nay bạn gửi rồi.';
      const letter = String(d.letter || '').trim().toUpperCase();
      if (!/^\p{L}$/u.test(letter)) return 'Chỉ gửi đúng 1 chữ cái thôi nha.';
      n.ghostSent = true;
      n.ghost = letter;
      onChange(room);
      return null;
    }
    if (!p.alive) return 'Bạn đi bán muối rồi mà 🧂';

    if (g.phase === 'night') {
      const n = g.night;
      const step = n.step;
      if (n.fake || !STEP_ROLE[step] || !STEP_ROLE[step](p)) return 'Chưa tới lượt bạn.';
      const isWolfStep = step === 'wolf' || step === 'wolf2';
      if (n.done && !isWolfStep) return 'Bạn đã chọn rồi.';
      const visit = (id) => { if (id) n.visits.add(id); };

      if (step === 'cupid') {
        const pair = Array.isArray(d.pair) ? d.pair : [];
        if (pair.length !== 2 || pair[0] === pair[1] || !pair.every((id) => isLiving(room, id))) {
          return 'Hãy chọn đúng 2 người khác nhau.';
        }
        g.lovers = [pair[0], pair[1]];
        pair.forEach(visit);
      } else if (step === 'doppel') {
        if (!isLiving(room, t) || t === p.id) return 'Không thể chọn người này.';
        g.doppel = { by: p.id, target: t, done: false };
        visit(t);
      } else if (isWolfStep) {
        if (n.done) return 'Cả bầy chốt đơn rồi.';
        if (!wolfOptions(room).includes(t)) return 'Không thể chọn người này.';
        n.wolfVotes[p.id] = t;
        if (!wolvesAgreed(room)) { onChange(room); return null; }
        finalizeWolves(room);
      } else if (step === 'vampire') {
        if (!isLiving(room, t) || t === p.id) return 'Không thể chọn người này.';
        n.vampire = t;
        visit(t);
      } else if (step === 'cult') {
        if (!isLiving(room, t) || g.cult.includes(t)) return 'Người này đã vào đạo rồi.';
        g.cult.push(t);
        visit(t);
      } else if (step === 'guard') {
        if (!isLiving(room, t) || t === g.lastGuard) return 'Không thể bảo vệ người này.';
        n.guard = t;
        visit(t);
      } else if (step === 'priest') {
        if (t && t !== 'skip') {
          if (!isLiving(room, t)) return 'Không thể ban phước người này.';
          g.blessed = t;
          g.priestUsed = true;
          visit(t);
        }
      } else if (step === 'seer') {
        if (!isLiving(room, t) || t === p.id) return 'Không thể soi người này.';
        n.seer = t;
        const tp = get(room, t);
        (g.seerLog[p.id] = g.seerLog[p.id] || []).push({ day: g.day, name: tp.name, isWolf: !!R(tp).pack || tp.role === 'nguoi-lai' });
        visit(t);
      } else if (step === 'sorcerer') {
        if (!isLiving(room, t) || t === p.id) return 'Không thể soi người này.';
        n.sorcerer = t;
        const tp = get(room, t);
        (g.sorcLog[p.id] = g.sorcLog[p.id] || []).push({ day: g.day, name: tp.name, isSeer: tp.role === 'tien-tri' });
        visit(t);
      } else if (step === 'witch') {
        const w = { heal: false, poison: null };
        if (d.heal) {
          if (!g.potions.heal || !n.wolfTarget) return 'Không thể dùng thuốc hồi sinh.';
          w.heal = true;
          g.potions.heal = false;
          visit(n.wolfTarget);
        } else if (d.poison) {
          if (!g.potions.poison || !isLiving(room, d.poison) || d.poison === p.id) return 'Không thể đầu độc người này.';
          w.poison = d.poison;
          g.potions.poison = false;
          visit(d.poison);
        }
        n.witch = w;
      }
      finishStep(room);
    } else if (g.phase === 'vote') {
      if (g.noVote[p.id]) return 'Bạn đã mất quyền vote.';
      if (t !== 'skip' && (!isLiving(room, t) || t === p.id)) return 'Không thể bỏ phiếu cho người này.';
      if (d.sabotage) {
        if (p.role !== 'ke-pha-hoai' || g.sabotageUsed || g.sabotage) return 'Bạn không thể đổi phiếu.';
        if (!isLiving(room, d.sabotage) || d.sabotage === p.id || g.noVote[d.sabotage]) return 'Không thể đổi phiếu người này.';
        g.sabotage = { by: p.id, victim: d.sabotage };
      }
      g.votes[p.id] = t;
      maybeEndVote(room);
    } else {
      return 'Chưa đến lúc hành động.';
    }
    onChange(room);
    return null;
  }

  // ---------- Dữ liệu gửi đi ----------
  const remain = (g) => (g.deadline ? Math.max(0, g.deadline - Date.now()) : null);

  function revealedRole(room, p) {
    const g = room.game;
    if (!g || !p.role) return null;
    if (g.phase === 'over' || (!p.alive && g.settings.revealOnDeath) || g.revealed[p.id]) return p.role;
    return null;
  }

  function promptFor(room, p) {
    const g = room.game;
    const opts = (fn) => living(room).filter(fn).map((o) => o.id);
    if (g.phase === 'hunter' && g.hunter && g.hunter.id === p.id) {
      return { type: 'hunter', title: 'Bạn đi bán muối rồi – kéo theo ai? 🔫', text: 'Chọn 1 người đi cùng, hoặc bỏ qua.', options: opts((o) => o.id !== p.id), allowSkip: true };
    }
    const n = g.night;
    if (!p.alive && p.role === 'hon-ma' && g.phase === 'night' && n) {
      return { type: 'ghost', title: 'Hồn Ma nhắn gì cho làng? 👻', text: 'Gửi đúng 1 chữ cái, sáng mai cả làng sẽ thấy.', done: n.ghostSent, letter: n.ghost };
    }
    if (!p.alive || !p.role) return null;
    if (g.phase === 'night' && n && !n.fake && STEP_ROLE[n.step] && STEP_ROLE[n.step](p)) {
      const step = n.step;
      const base = { done: n.done };
      switch (step) {
        case 'cupid':
          return { ...base, type: 'cupid', title: 'Se duyên cho ai đây? 💘', text: 'Chạm chọn 2 người (chọn cả bạn cũng được), rồi bấm Ghép đôi.',
            options: opts(() => true), pairNames: n.done && g.lovers ? g.lovers.map((id) => nameOf(room, id)) : null };
        case 'doppel':
          return { ...base, type: 'pick', icon: '🪞', title: 'Sao chép ai đây? 🪞', text: 'Khi người này chết, bạn nhận luôn vai của họ.',
            options: opts((o) => o.id !== p.id), choice: g.doppel ? g.doppel.target : null, doneText: 'Đã chọn' };
        case 'wolf': case 'wolf2': {
          const wolves = pack(room);
          const hasElder = wolves.some((w) => w.role === 'soi-truong-lao');
          const target = step === 'wolf2' ? n.wolfTarget2 : n.wolfTarget;
          return {
            ...base, type: 'wolf', title: step === 'wolf2' ? 'Sói Con mất rồi – cắn thêm 1 người! 🐺' : 'Cả bầy chốt đơn ai? 🐺',
            text: n.done ? 'Chốt xong, nhắm mắt lại.'
              : hasElder ? 'Cả bầy đều chọn. Nếu khác nhau thì Sói Trưởng Lão quyết 👑'
                : 'Cả bầy phải chọn cùng 1 người.',
            options: wolfOptions(room), choice: n.wolfVotes[p.id] || null, canChange: !n.done,
            wolfVotes: wolves.map((w) => ({ name: w.name, me: w.id === p.id, elder: w.role === 'soi-truong-lao', target: nameOf(room, n.wolfVotes[w.id]) })),
            agreedName: n.done ? nameOf(room, target) : null,
          };
        }
        case 'vampire':
          return { ...base, type: 'pick', title: 'Đêm nay hút máu ai? 🧛', text: 'Người bị hút máu sẽ chết vào sáng mai (trừ khi được bảo vệ).',
            options: opts((o) => o.id !== p.id), choice: n.vampire, doneText: 'Đã hút máu' };
        case 'cult':
          return { ...base, type: 'pick', title: 'Kết nạp ai vào giáo phái? 🕯️', text: `Giáo phái hiện có ${g.cult.length} người. Người được kết nạp không biết mình đã vào đạo.`,
            options: opts((o) => !g.cult.includes(o.id)), choice: null, doneText: 'Đã kết nạp', cult: g.cult.map((id) => nameOf(room, id)) };
        case 'guard':
          return { ...base, type: 'pick', title: 'Đêm nay bảo kê ai? 🛡️',
            text: g.lastGuard ? `Không được bảo kê ${nameOf(room, g.lastGuard)} 2 đêm liền.` : 'Người được bảo kê sẽ không bị cắn đêm nay.',
            options: opts((o) => o.id !== g.lastGuard), choice: n.guard, doneText: 'Đã bảo kê' };
        case 'priest':
          return { ...base, type: 'pick', title: 'Ban phước cho ai? ✝️', text: 'Chỉ dùng được 1 lần mỗi ván. Người được ban phước thoát chết 1 lần trong đêm.',
            options: opts(() => true), allowSkip: true, skipText: 'Để dành 🙏', choice: g.blessed, doneText: g.priestUsed ? 'Đã ban phước' : 'Để dành' };
        case 'seer': {
          const log = g.seerLog[p.id] || [];
          return { ...base, type: 'seer', title: 'Check var ai đây? 🔮', text: 'Soi 1 người xem là người hay là sói.',
            options: opts((o) => o.id !== p.id), result: n.done ? log[log.length - 1] : null };
        }
        case 'sorcerer': {
          const log = g.sorcLog[p.id] || [];
          return { ...base, type: 'sorcerer', title: 'Tìm Tiên Tri nào 🪄', text: 'Soi 1 người xem có phải Tiên Tri không.',
            options: opts((o) => o.id !== p.id), result: n.done ? log[log.length - 1] : null };
        }
        case 'witch':
          return { ...base, type: 'witch', title: 'Lượt của Phù Thủy 🧪',
            victim: nameOf(room, n.wolfTarget), victim2: nameOf(room, n.wolfTarget2),
            canHeal: g.potions.heal && !!n.wolfTarget, canPoison: g.potions.poison,
            options: opts((o) => o.id !== p.id) };
        default: return null;
      }
    }
    if (g.phase === 'vote') {
      if (g.noVote[p.id]) return { type: 'info', title: 'Bạn không được vote 🤐', text: 'Kẻ Ngốc đã lộ vai nên mất quyền bỏ phiếu. Vẫn được nói, cứ chém gió giúp làng.' };
      return {
        type: 'vote', title: 'Vote ai ra đảo? 🏝️',
        text: p.role === 'thi-truong' ? 'Bạn là Thị Trưởng: phiếu của bạn tính x2.' : 'Đổi phiếu thoải mái cho đến khi hết giờ.',
        options: opts((o) => o.id !== p.id), allowSkip: true, choice: g.votes[p.id] || null,
        sabotage: p.role === 'ke-pha-hoai' && !g.sabotageUsed
          ? { options: opts((o) => o.id !== p.id && !g.noVote[o.id]), chosen: g.sabotage ? nameOf(room, g.sabotage.victim) : null }
          : null,
      };
    }
    return null;
  }

  function voteProgress(room) {
    const g = room.game;
    if (g.phase !== 'vote') return null;
    const a = voters(room);
    return { done: a.filter((p) => g.votes[p.id]).length, total: a.length };
  }

  function playerGame(room, p) {
    const g = room.game;
    if (!g) return null;
    const lover = loverOf(room, p);
    return {
      phase: g.phase, day: g.day, step: g.step, remain: remain(g),
      announce: g.announce, winner: g.winner,
      myTeam: teamOf(room, p),
      lover: lover ? { id: lover.id, name: lover.name, alive: lover.alive, mixed: loversMixed(room) } : null,
      lastVote: g.phase === 'verdict' || g.phase === 'over' ? g.lastVote : null,
      progress: voteProgress(room),
      prompt: promptFor(room, p),
      seerLog: p.role === 'tien-tri' ? g.seerLog[p.id] || [] : null,
      sorcLog: p.role === 'phap-su' ? g.sorcLog[p.id] || [] : null,
      insomLog: p.role === 'lao-mat-ngu' ? g.insomLog[p.id] || [] : null,
      cult: p.role === 'giao-chu' ? g.cult.map((id) => ({ name: nameOf(room, id), alive: isLiving(room, id) })) : null,
      notes: g.notes[p.id] || [],
      potions: p.role === 'phu-thuy' ? g.potions : null,
      hunterName: g.phase === 'hunter' && g.hunter ? nameOf(room, g.hunter.id) : null,
      revealOnDeath: g.settings.revealOnDeath,
    };
  }

  function hostGame(room) {
    const g = room.game;
    if (!g) return null;
    const n = g.night || {};
    const s = [];
    const nm = (id) => nameOf(room, id);
    if (g.lovers) s.push(`💘 Cặp Đôi: ${g.lovers.map(nm).join(' ❤ ')}${loversMixed(room) ? ' (khác phe → phe Cặp Đôi)' : ''}`);
    if (g.doppel) s.push(`🪞 Kẻ Sao Chép ${nm(g.doppel.by)} → ${nm(g.doppel.target)}${g.doppel.done ? ' (đã nhận vai)' : ''}`);
    const wv = Object.entries(n.wolfVotes || {}).map(([w, t]) => `${nm(w)} → ${nm(t)}`);
    s.push(`🐺 Sói: ${wv.length ? wv.join(', ') : '—'}${n.wolfTarget ? ` ⇒ cắn ${nm(n.wolfTarget)}` : ''}${n.wolfTarget2 ? ` + ${nm(n.wolfTarget2)}` : ''}`);
    if (n.vampire) s.push(`🧛 Ma Cà Rồng hút: ${nm(n.vampire)}`);
    if (g.cult.length > 1) s.push(`🕯️ Giáo phái: ${g.cult.map(nm).join(', ')}`);
    s.push(`🛡️ Bảo Vệ: ${nm(n.guard) || '—'} · 🔮 Tiên Tri soi: ${nm(n.seer) || '—'}${n.sorcerer ? ` · 🪄 Pháp Sư soi: ${nm(n.sorcerer)}` : ''}`);
    if (n.witch) s.push(`🧪 Phù Thủy: ${n.witch.heal ? 'Cứu người' : n.witch.poison ? `Đầu độc ${nm(n.witch.poison)}` : 'Không dùng'}`);
    if (g.blessed) s.push(`✝️ Được ban phước: ${nm(g.blessed)}`);
    s.push(`Thuốc còn: ${[g.potions.heal && 'hồi sinh', g.potions.poison && 'độc'].filter(Boolean).join(', ') || 'hết'} · Phá Hoại ${g.sabotageUsed ? 'đã' : 'chưa'} đổi phiếu`);
    return {
      phase: g.phase, day: g.day, step: g.step, remain: remain(g),
      announce: g.announce, narration: g.narration, narrId: g.narrId, winner: g.winner,
      lastVote: g.phase === 'verdict' || g.phase === 'over' ? g.lastVote : null,
      progress: voteProgress(room),
      settings: g.settings,
      hunterName: g.phase === 'hunter' && g.hunter ? nameOf(room, g.hunter.id) : null,
      votes: g.phase === 'vote' ? Object.fromEntries(Object.entries(g.votes).map(([k, v]) => [k, v === 'skip' ? 'Bỏ qua' : nameOf(room, v)])) : null,
      secret: { lines: s },
    };
  }

  return { start, stop, skip, act, recheck, playerGame, hostGame, revealedRole };
}

module.exports = { createEngine, DEFAULTS };
