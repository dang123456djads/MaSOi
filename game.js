// Bộ máy quản trò tự động: đêm → (phù thủy) → ngày thảo luận → bỏ phiếu → kết quả → đêm ...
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

function createEngine(onChange) {
  const timers = new Map();

  const R = (p) => byId[p.role];
  const living = (room) => room.players.filter((p) => p.role && p.alive);
  const get = (room, id) => room.players.find((p) => p.id === id);
  const isLiving = (room, id) => { const p = get(room, id); return !!(p && p.role && p.alive); };
  const withRole = (room, roleId) => living(room).filter((p) => p.role === roleId);
  const pack = (room) => living(room).filter((p) => R(p).pack);
  const nameOf = (room, id) => { const p = id && get(room, id); return p ? p.name : null; };
  const label = (room, p) => (room.game.settings.revealOnDeath ? `${p.name} (${R(p).name})` : p.name);

  function setPhase(room, phase, sec, narration) {
    const g = room.game;
    g.phase = phase;
    g.step += 1;
    g.deadline = sec ? Date.now() + sec * 1000 : null;
    if (narration !== undefined) { g.narration = narration.trim(); g.narrId = g.step; }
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
      potions: { heal: true, poison: true }, sabotageUsed: false, lastGuard: null,
      seerLog: {}, announce: null, narration: '', narrId: 0,
      night: null, votes: {}, sabotage: null, lastVote: null, hunter: null, pendingDied: null, winner: null,
      lovers: null, // [id, id] do Thần Tình Yêu ghép đêm 1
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

  // Các vai có trong ván (tính từ lúc chia bài) → quyết định thứ tự gọi
  function nightOrder(room) {
    const roles = room.players.filter((p) => p.role).map((p) => p.role);
    const order = [];
    if (room.game.day === 1 && roles.includes('than-tinh-yeu')) order.push('cupid');
    if (roles.some((r) => byId[r].pack)) order.push('wolf');
    if (roles.includes('bao-ve')) order.push('guard');
    if (roles.includes('tien-tri')) order.push('seer');
    if (roles.includes('phu-thuy')) order.push('witch');
    return order;
  }

  // Người (còn sống) đang được gọi ở bước này
  function stepActors(room, step) {
    const g = room.game;
    if (step === 'cupid') return withRole(room, 'than-tinh-yeu');
    if (step === 'wolf') return pack(room);
    if (step === 'guard') return withRole(room, 'bao-ve');
    if (step === 'seer') return withRole(room, 'tien-tri');
    if (step === 'witch') return (g.potions.heal || g.potions.poison) ? withRole(room, 'phu-thuy') : [];
    return [];
  }

  function startNight(room) {
    const g = room.game;
    g.night = {
      order: nightOrder(room), idx: -1, step: null, fake: false, done: false,
      guard: null, wolfVotes: {}, seer: null, wolfTarget: null, witch: null,
    };
    nextNightStep(room, L.nightStart(g.day));
  }

  function nextNightStep(room, prefix) {
    const g = room.game;
    const n = g.night;
    n.idx += 1;
    if (n.idx >= n.order.length) {
      if (n.wolfTarget === null) finalizeWolves(room);
      resolveNight(room);
      return;
    }
    const step = n.order[n.idx];
    if (step === 'witch' && n.wolfTarget === null) finalizeWolves(room);
    const info = NIGHT_STEPS[step];
    n.step = step;
    n.done = false;
    // Vai đã chết vẫn được gọi, chờ vài giây để không ai đoán ra
    n.fake = stepActors(room, step).length === 0;
    g.announce = { title: `Đêm ${g.day}`, lines: [`${info.icon} ${L.calling(info.label)}`, L.othersSleep()] };
    const sec = n.fake ? 6 + crypto.randomInt(0, 6) : g.settings.nightSec;
    setPhase(room, 'night', sec, `${prefix} ${pick(info.wake)}`);
  }

  // Kết thúc bước hiện tại: chờ một chút (để người chơi kịp xem) rồi gọi vai tiếp theo
  function finishStep(room, lingerSec) {
    const g = room.game;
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
    const n = room.game.night;
    if (n.step === 'wolf') finalizeWolves(room);
    if (n.step === 'cupid' && !room.game.lovers) {
      // Thần Tình Yêu không chọn kịp → máy tự ghép ngẫu nhiên
      const pool = living(room).map((p) => p.id);
      if (pool.length >= 2) {
        const a = pick(pool);
        room.game.lovers = [a, pick(pool.filter((id) => id !== a))];
      }
    }
    nextNightStep(room, pick(NIGHT_STEPS[n.step].sleep));
  }

  // ---------- Cặp Đôi ----------
  const loverOf = (room, p) => {
    const l = room.game && room.game.lovers;
    if (!l || !l.includes(p.id)) return null;
    return get(room, l[0] === p.id ? l[1] : l[0]) || null;
  };
  // Cặp Đôi khác phe (1 Sói + 1 Dân) → thành phe riêng
  const loversMixed = (room) => {
    const l = room.game && room.game.lovers;
    if (!l) return false;
    const [a, b] = l.map((id) => get(room, id));
    return !!(a && b && R(a).team !== R(b).team);
  };
  const teamOf = (room, p) => (loverOf(room, p) && loversMixed(room) ? 'love' : R(p).team);

  // Sói đã thống nhất chưa? (tất cả cùng chọn 1 người, hoặc Trưởng Lão đã chốt khi cả bầy đã chọn)
  function wolvesAgreed(room) {
    const n = room.game.night;
    const wolves = pack(room);
    if (!wolves.length || !wolves.every((w) => isLiving(room, n.wolfVotes[w.id]))) return false;
    const elder = wolves.find((w) => w.role === 'soi-truong-lao');
    if (elder) return true;
    return new Set(wolves.map((w) => n.wolfVotes[w.id])).size === 1;
  }

  function finalizeWolves(room) {
    const g = room.game;
    const n = g.night;
    const wolves = pack(room);
    const elder = wolves.find((w) => w.role === 'soi-truong-lao' && isLiving(room, n.wolfVotes[w.id]));
    let target = null;
    if (elder) {
      target = n.wolfVotes[elder.id];
    } else {
      const tally = {};
      wolves.forEach((w) => {
        const t = n.wolfVotes[w.id];
        if (isLiving(room, t)) tally[t] = (tally[t] || 0) + 1;
      });
      const max = Math.max(0, ...Object.values(tally));
      const top = Object.keys(tally).filter((k) => tally[k] === max);
      if (top.length) target = pick(top);
      else if (wolves.length) {
        // Sói không chọn ai → chọn ngẫu nhiên
        const prey = living(room).filter((p) => !R(p).pack);
        if (prey.length) target = pick(prey).id;
      }
    }
    n.wolfTarget = target || '';
  }

  function resolveNight(room) {
    const g = room.game;
    const n = g.night;
    const ids = [];
    const healed = n.witch && n.witch.heal;
    if (n.wolfTarget && n.wolfTarget !== n.guard && !healed) ids.push(n.wolfTarget);
    if (n.witch && n.witch.poison) ids.push(n.witch.poison);
    g.lastGuard = n.guard;
    const died = kill(room, ids, 'night');
    g.announce = {
      title: `Ngày ${g.day}`,
      lines: died.length ? died.map((d) => deathLine(room, d)) : [L.peacefulNight()],
    };
    const narr = L.dawn(died.map((d) => d.p.name));
    afterDeaths(room, died, 'day', narr);
  }

  // ---------- Chết ----------
  function kill(room, ids, reason) {
    const out = [];
    const queue = [...new Set(ids)].map((id) => ({ id, reason }));
    while (queue.length) {
      const { id, reason: why } = queue.shift();
      const p = get(room, id);
      if (!p || !p.role || !p.alive) continue;
      p.alive = false;
      out.push({ p, reason: why });
      const lover = loverOf(room, p);
      if (lover && lover.alive) queue.push({ id: lover.id, reason: 'love' });
    }
    return out;
  }

  function deathLine(room, d) {
    const l = label(room, d.p);
    return (L.death[d.reason] || L.death.night)(l);
  }

  function afterDeaths(room, died, next, narr) {
    const g = room.game;
    // Thợ Săn được bắn trước khi xét thắng thua (phát bắn có thể đổi kết quả)
    const h = died.find((d) => d.p.role === 'tho-san');
    const werewolvesLeft = living(room).some((p) => R(p).pack);
    if (h && werewolvesLeft && living(room).length > 0) {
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
      setPhase(room, 'day', g.settings.discussSec,
        `${narr} ${L.discuss(fmtTime(g.settings.discussSec))}`);
    } else {
      g.day += 1;
      startNight(room);
    }
  }

  function hunterShoot(room, target) {
    const g = room.game;
    const h = g.hunter;
    g.hunter = null;
    const died = target && isLiving(room, target) ? kill(room, [target], 'shot') : [];
    const lines = died.length ? died.map((d) => deathLine(room, d)) : [L.hunterNoShot()];
    g.announce = { title: g.announce.title, lines: [...g.announce.lines, ...lines] };
    const narr = L.hunterShot(died.map((d) => d.p.name));
    afterDeaths(room, died, h.next, narr);
  }

  function checkWin(room, narr) {
    const g = room.game;
    const a = living(room);
    const wolfSide = a.filter((p) => R(p).team === 'wolf').length;
    const werewolves = a.filter((p) => R(p).pack).length;
    let winner = null;
    if (a.length === 2 && loversMixed(room) && a.every((p) => loverOf(room, p))) winner = 'love';
    else if (werewolves === 0) winner = 'village';
    else if (wolfSide >= a.length - wolfSide) winner = 'wolf';
    if (!winner) return false;
    g.winner = winner;
    g.announce = { title: L.winTitle(winner), lines: g.announce ? g.announce.lines : [] };
    clearTimeout(timers.get(room.code));
    setPhase(room, 'over', 0, `${narr || ''} ${L.winSay(winner)}`);
    return true;
  }

  // ---------- Ngày & bỏ phiếu ----------
  function startVote(room) {
    const g = room.game;
    g.votes = {};
    g.sabotage = null;
    setPhase(room, 'vote', g.settings.voteSec,
      L.voteStart());
    maybeEndVote(room);
  }

  function maybeEndVote(room) {
    const g = room.game;
    if (g.phase === 'vote' && living(room).every((p) => g.votes[p.id])) endVote(room);
  }

  function endVote(room) {
    const g = room.game;
    const a = living(room);
    let sabotaged = false;
    if (g.sabotage) {
      const s = get(room, g.sabotage.by);
      if (s && s.alive && isLiving(room, g.sabotage.victim)) {
        g.votes[g.sabotage.victim] = g.votes[s.id] || 'skip';
        sabotaged = true;
      }
      g.sabotageUsed = true;
    }
    const tally = {};
    const list = a.map((p) => {
      const t = g.votes[p.id] || 'skip';
      if (t !== 'skip' && isLiving(room, t)) tally[t] = (tally[t] || 0) + 1;
      return { from: p.name, to: t === 'skip' ? null : nameOf(room, t) };
    });
    const max = Math.max(0, ...Object.values(tally));
    const top = Object.keys(tally).filter((k) => tally[k] === max);
    let died = [];
    let lines;
    if (max > 0 && top.length === 1) {
      died = kill(room, [top[0]], 'vote');
      lines = died.map((d) => deathLine(room, d));
    } else {
      lines = [max > 0 ? L.voteTie() : L.voteNone()];
    }
    if (sabotaged) lines.push(L.sabotaged());
    g.lastVote = {
      day: g.day,
      list,
      tally: Object.entries(tally).map(([id, count]) => ({ name: nameOf(room, id), count })).sort((x, y) => y.count - x.count),
    };
    g.announce = { title: L.voteTitle(g.day), lines };
    const narr = died.length
      ? L.hanged(died[0].p.name, died.slice(1).map((d) => d.p.name))
      : lines[0].replace(/^\S+\s/, '');
    g.pendingDied = died;
    if (!died.some((d) => d.p.role === 'tho-san') && checkWin(room, narr)) return;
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
      if (g.phase === 'night' && g.night.step === 'wolf' && !g.night.done && wolvesAgreed(room)) finishStep(room, 2);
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
    if (!p.alive) return 'Bạn đi bán muối rồi mà 🧂';

    if (g.phase === 'night') {
      const n = g.night;
      const step = n.step;
      const mine = (step === 'cupid' && p.role === 'than-tinh-yeu')
        || (step === 'wolf' && R(p).pack) || (step === 'guard' && p.role === 'bao-ve')
        || (step === 'seer' && p.role === 'tien-tri') || (step === 'witch' && p.role === 'phu-thuy');
      if (!mine) return 'Chưa tới lượt bạn.';
      if (n.done && step !== 'wolf') return 'Bạn đã chọn rồi.';
      if (step === 'cupid') {
        const pair = Array.isArray(d.pair) ? d.pair : [];
        if (pair.length !== 2 || pair[0] === pair[1] || !pair.every((id) => isLiving(room, id))) {
          return 'Hãy chọn đúng 2 người khác nhau.';
        }
        g.lovers = [pair[0], pair[1]];
        finishStep(room, 3);
      } else if (step === 'wolf') {
        if (n.done) return 'Cả bầy chốt đơn rồi.';
        if (!isLiving(room, t) || R(get(room, t)).pack) return 'Không thể chọn người này.';
        n.wolfVotes[p.id] = t;
        if (wolvesAgreed(room)) finishStep(room, 3);
      } else if (step === 'guard') {
        if (!isLiving(room, t) || t === g.lastGuard) return 'Không thể bảo vệ người này.';
        n.guard = t;
        finishStep(room, 2);
      } else if (step === 'seer') {
        if (!isLiving(room, t) || t === p.id) return 'Không thể soi người này.';
        n.seer = t;
        const tp = get(room, t);
        (g.seerLog[p.id] = g.seerLog[p.id] || []).push({ day: g.day, name: tp.name, isWolf: !!R(tp).pack });
        finishStep(room, 5); // cho Tiên Tri thời gian đọc kết quả
      } else if (step === 'witch') {
        const w = { heal: false, poison: null };
        if (d.heal) {
          if (!g.potions.heal || !n.wolfTarget) return 'Không thể dùng thuốc hồi sinh.';
          w.heal = true;
          g.potions.heal = false;
        } else if (d.poison) {
          if (!g.potions.poison || !isLiving(room, d.poison) || d.poison === p.id) return 'Không thể đầu độc người này.';
          w.poison = d.poison;
          g.potions.poison = false;
        }
        n.witch = w;
        finishStep(room, 2);
      }
    } else if (g.phase === 'vote') {
      if (t !== 'skip' && (!isLiving(room, t) || t === p.id)) return 'Không thể bỏ phiếu cho người này.';
      if (d.sabotage) {
        if (p.role !== 'ke-pha-hoai' || g.sabotageUsed || g.sabotage) return 'Bạn không thể đổi phiếu.';
        if (!isLiving(room, d.sabotage) || d.sabotage === p.id) return 'Không thể đổi phiếu người này.';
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
    if (g.phase === 'over' || (!p.alive && g.settings.revealOnDeath)) return p.role;
    return null;
  }

  function promptFor(room, p) {
    const g = room.game;
    const opts = (fn) => living(room).filter(fn).map((o) => o.id);
    if (g.phase === 'hunter' && g.hunter && g.hunter.id === p.id) {
      return { type: 'hunter', title: 'Bạn đi bán muối rồi – kéo theo ai? 🔫', text: 'Chọn 1 người đi cùng, hoặc bỏ qua.', options: opts((o) => o.id !== p.id), allowSkip: true };
    }
    if (!p.alive || !p.role) return null;
    const n = g.night;
    if (g.phase === 'night' && n && !n.fake) {
      const step = n.step;
      if (step === 'cupid' && p.role === 'than-tinh-yeu') {
        return {
          type: 'cupid', title: 'Se duyên cho ai đây? 💘',
          text: 'Chạm chọn 2 người (chọn cả bạn cũng được), rồi bấm Ghép đôi.',
          options: opts(() => true), done: n.done,
          pairNames: n.done && g.lovers ? g.lovers.map((id) => nameOf(room, id)) : null,
        };
      }
      if (step === 'guard' && p.role === 'bao-ve') {
        return {
          type: 'guard', title: 'Đêm nay bảo kê ai? 🛡️',
          text: g.lastGuard ? `Không được bảo kê ${nameOf(room, g.lastGuard)} 2 đêm liền.` : 'Người được bảo kê sẽ không bị sói cắn.',
          options: opts((o) => o.id !== g.lastGuard), done: n.done, choice: n.guard,
        };
      }
      if (step === 'wolf' && R(p).pack) {
        const wolves = pack(room);
        const hasElder = wolves.some((w) => w.role === 'soi-truong-lao');
        return {
          type: 'wolf', title: 'Cả bầy chốt đơn ai? 🐺',
          text: n.done ? 'Chốt xong, nhắm mắt lại.'
            : hasElder ? 'Cả bầy đều chọn. Nếu khác nhau thì Sói Trưởng Lão quyết 👑'
              : 'Cả bầy phải chọn cùng 1 người.',
          options: opts((o) => !R(o).pack), choice: n.wolfVotes[p.id] || null, done: n.done, canChange: !n.done,
          wolfVotes: wolves.map((w) => ({ name: w.name, me: w.id === p.id, elder: w.role === 'soi-truong-lao', target: nameOf(room, n.wolfVotes[w.id]) })),
          agreedName: n.done ? nameOf(room, n.wolfTarget) : null,
        };
      }
      if (step === 'seer' && p.role === 'tien-tri') {
        const log = g.seerLog[p.id] || [];
        return {
          type: 'seer', title: 'Check var ai đây? 🔮', text: 'Soi 1 người xem là người hay là sói.',
          options: opts((o) => o.id !== p.id), done: n.done,
          result: n.done ? log[log.length - 1] : null,
        };
      }
      if (step === 'witch' && p.role === 'phu-thuy') {
        return {
          type: 'witch', title: 'Lượt của Phù Thủy 🧪', done: n.done,
          victim: nameOf(room, n.wolfTarget),
          canHeal: g.potions.heal && !!n.wolfTarget, canPoison: g.potions.poison,
          options: opts((o) => o.id !== p.id),
        };
      }
      return null;
    }
    if (g.phase === 'vote') {
      return {
        type: 'vote', title: 'Vote ai ra đảo? 🏝️', text: 'Đổi phiếu thoải mái cho đến khi hết giờ.',
        options: opts((o) => o.id !== p.id), allowSkip: true, choice: g.votes[p.id] || null,
        sabotage: p.role === 'ke-pha-hoai' && !g.sabotageUsed
          ? { options: opts((o) => o.id !== p.id), chosen: g.sabotage ? nameOf(room, g.sabotage.victim) : null }
          : null,
      };
    }
    return null;
  }

  function voteProgress(room) {
    const g = room.game;
    if (g.phase !== 'vote') return null;
    const a = living(room);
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
      potions: p.role === 'phu-thuy' ? g.potions : null,
      hunterName: g.phase === 'hunter' && g.hunter ? nameOf(room, g.hunter.id) : null,
      revealOnDeath: g.settings.revealOnDeath,
    };
  }

  function hostGame(room) {
    const g = room.game;
    if (!g) return null;
    const n = g.night || {};
    return {
      phase: g.phase, day: g.day, step: g.step, remain: remain(g),
      announce: g.announce, narration: g.narration, narrId: g.narrId, winner: g.winner,
      lastVote: g.phase === 'verdict' || g.phase === 'over' ? g.lastVote : null,
      progress: voteProgress(room),
      settings: g.settings,
      hunterName: g.phase === 'hunter' && g.hunter ? nameOf(room, g.hunter.id) : null,
      votes: g.phase === 'vote' ? Object.fromEntries(Object.entries(g.votes).map(([k, v]) => [k, v === 'skip' ? 'Bỏ qua' : nameOf(room, v)])) : null,
      secret: {
        lovers: g.lovers ? g.lovers.map((id) => nameOf(room, id)) : null,
        loversMixed: loversMixed(room),
        guard: nameOf(room, n.guard),
        wolfVotes: Object.entries(n.wolfVotes || {}).map(([w, t]) => `${nameOf(room, w)} → ${nameOf(room, t)}`),
        wolfTarget: nameOf(room, n.wolfTarget),
        seer: nameOf(room, n.seer),
        witch: n.witch ? (n.witch.heal ? 'Cứu người' : n.witch.poison ? `Đầu độc ${nameOf(room, n.witch.poison)}` : 'Không dùng') : null,
        potions: g.potions,
        sabotageUsed: g.sabotageUsed,
      },
    };
  }

  return { start, stop, skip, act, recheck, playerGame, hostGame, revealedRole };
}

module.exports = { createEngine, DEFAULTS };
