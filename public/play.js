(() => {
  const { TEAMS, byId, cardUrl } = window.MaSoi;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };

  const params = new URLSearchParams(location.search);
  let code = (params.get('room') || '').trim();
  let session = code ? store.get('masoi.player.' + code) : null; // { token, name }
  let state = null;
  let revealed = false;
  let deadSeen = null; // danh sách người chết lần trước (để làm hiệu ứng người vừa chết)
  let lastRound = null;
  let stopped = false; // bị mời ra / mở ở nơi khác
  let gameEnd = null;
  let uiStep = null;
  let witchMode = 'main';
  let sabotageChoice = '';
  let cupidSel = [];
  let shownNotes = 0;

  const socket = io();
  if (!session) showJoin();

  let toastTimer;
  function toast(msg, isErr) {
    const t = $('toast');
    t.textContent = msg;
    t.className = 'toast show' + (isErr ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = 'toast'; }, 3000);
  }

  function show(view) {
    ['joinView', 'lobbyView', 'roleView', 'gameView', 'kickedView'].forEach((v) => { $(v).hidden = v !== view; });
  }

  function showJoin(err) {
    show('joinView');
    $('codeField').hidden = !!params.get('room');
    if (!$('codeInput').value) $('codeInput').value = code;
    if (session && session.name && !$('nameInput').value) $('nameInput').value = session.name;
    $('roomHint').textContent = code ? `Phòng ${code}` : '';
    if (err) toast(err, true);
  }

  // ---------- Kết nối ----------
  function join(name) {
    const payload = { code, name };
    if (!name && session) payload.token = session.token;
    $('joinBtn').disabled = true;
    socket.emit('player:join', payload, (res) => {
      $('joinBtn').disabled = false;
      if (!res || !res.ok) {
        if (!name) { store.del('masoi.player.' + code); session = null; }
        return showJoin(res && res.error);
      }
      stopped = false;
      code = res.code;
      session = { token: res.token, name: res.name };
      store.set('masoi.player.' + code, session);
      if (!params.get('room')) history.replaceState(null, '', '/play?room=' + code);
    });
  }

  socket.on('connect', () => {
    $('conn').hidden = true;
    if (stopped) return;
    if (code && session && session.token) join();
    else if (!state) showJoin();
  });
  socket.on('disconnect', () => { if (!stopped) $('conn').hidden = false; });

  socket.on('player:state', (s) => {
    if (stopped) return;
    const newRound = s.phase === 'assigned' && s.me.role && s.round !== lastRound;
    if (newRound) {
      if (lastRound !== null && navigator.vibrate) navigator.vibrate([120, 60, 120]);
      revealed = false;
      lastRound = s.round;
      const f = $('flip');
      f.classList.remove('deal'); void f.offsetWidth; f.classList.add('deal');
    }
    state = s;
    gameEnd = s.game && s.game.remain != null ? Date.now() + s.game.remain : null;
    if (s.game && s.game.step !== uiStep) {
      if (uiStep !== null && s.game.prompt && navigator.vibrate) navigator.vibrate(200);
      uiStep = s.game.step; witchMode = 'main'; sabotageChoice = ''; cupidSel = [];
    }
    render();
  });

  socket.on('player:kicked', () => {
    stopped = true;
    store.del('masoi.player.' + code);
    session = null;
    state = null;
    $('kickedMsg').textContent = 'Quản trò đã mời bạn ra khỏi phòng.';
    show('kickedView');
  });

  socket.on('player:replaced', () => {
    stopped = true;
    $('kickedMsg').textContent = 'Bạn vừa mở phòng này ở một tab hoặc thiết bị khác.';
    show('kickedView');
  });

  // ---------- Sự kiện giao diện ----------
  $('joinForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('nameInput').value.trim();
    if (!params.get('room')) code = $('codeInput').value.trim();
    if (!/^\d{4}$/.test(code)) return toast('Mã phòng gồm 4 chữ số', true);
    if (!name) return toast('Hãy nhập tên của bạn', true);
    session = null;
    join(name);
  });

  $('rejoinBtn').addEventListener('click', () => {
    stopped = false;
    if (session && session.token) join();
    else showJoin();
  });

  function leave() {
    if (!confirm('Rời khỏi phòng?')) return;
    socket.emit('player:leave');
    store.del('masoi.player.' + code);
    session = null;
    state = null;
    lastRound = null;
    $('nameInput').value = '';
    showJoin();
  }
  $('leaveBtn1').addEventListener('click', leave);
  $('leaveBtn2').addEventListener('click', leave);

  let flipTimer = null;
  $('flip').addEventListener('click', () => {
    const f = $('flip');
    revealed = !revealed;
    f.classList.remove('revealing', 'hiding', 'deal');
    clearTimeout(flipTimer);
    if (!FX.reduced()) {
      void f.offsetWidth;
      f.classList.add(revealed ? 'revealing' : 'hiding');
      flipTimer = setTimeout(() => f.classList.remove('revealing', 'hiding'), revealed ? 1200 : 650);
    }
    render();
    if (revealed) {
      // Bung sáng màu phe đúng lúc lá bài lật qua
      const role = state && state.me.role && byId[state.me.role];
      const color = role ? TEAMS[role.team].color : '#e9b65c';
      setTimeout(() => { FX.burst(f, color, 22); if (navigator.vibrate) navigator.vibrate([20, 40, 60]); }, 560);
      setTimeout(() => { FX.stagger($('roleInfo'), 110); FX.replay($('roleTeam'), 'fx-pop'); }, 700);
    }
  });

  // ---------- Hiển thị ----------
  function render() {
    if (!state) return;
    const me = state.me;
    const role = me.role && byId[me.role];
    document.body.classList.remove('night', 'day');
    if (state.game && role) return renderGame();

    if (state.phase !== 'assigned' || !role) {
      show('lobbyView');
      $('lobbyCode').textContent = state.code;
      $('helloName').textContent = me.name;
      $('rosterCount').textContent = `(${state.players.length})`;
      $('roster').innerHTML = state.players.map((p) =>
        `<li class="${p.id === me.id ? 'me' : ''}${p.alive ? '' : ' dead'}"><span class="dot${p.connected ? ' on' : ''}"></span>${esc(p.name)}</li>`
      ).join('');
      const waitText = state.phase === 'assigned'
        ? 'Ván đang chạy, đợi ván sau nha…'
        : 'Chờ xíu, quản trò đang chia bài…';
      document.querySelector('.waiting p').textContent = waitText;
      return;
    }

    show('roleView');
    $('roundNo').textContent = state.round;
    $('meName').textContent = me.name;
    $('deadBadge').hidden = me.alive;

    const flip = $('flip');
    flip.style.setProperty('--team', TEAMS[role.team].color);
    flip.classList.toggle('revealed', revealed);
    flip.classList.toggle('dead', !me.alive);
    flip.setAttribute('aria-label', revealed ? 'Chạm để úp bài' : 'Chạm để xem vai');
    const img = $('roleImg');
    if (img.dataset.role !== role.id) {
      img.src = cardUrl(role.id);
      img.alt = role.name;
      img.dataset.role = role.id;
    }

    $('roleInfo').hidden = !revealed;
    $('tip').textContent = revealed
      ? 'Chạm lá bài lần nữa để úp lại.'
      : 'Che màn hình khi xem vai của mình.';
    if (!revealed) return;

    $('roleName').textContent = role.name;
    const team = TEAMS[role.team];
    $('roleTeam').textContent = team.name;
    $('roleTeam').style.color = team.color;
    $('roleDesc').textContent = role.desc;

    $('extra').innerHTML = extrasHtml();
  }

  function extrasHtml() {
    let extra = '';
    const x = state.extra || {};
    if (x.pack) {
      extra += `<div class="extra-box"><h3>Đồng bọn của bạn</h3>${
        x.pack.length
          ? '<ul>' + x.pack.map((o) => `<li>${esc(o.name)} <span>– ${esc(o.role)}${o.alive ? '' : ' ☠'}</span></li>`).join('') + '</ul>'
          : '<div class="muted">Bạn là con sói duy nhất.</div>'
      }</div>`;
    }
    if (x.wolves) {
      extra += `<div class="extra-box"><h3>Bầy sói bạn phục vụ</h3>${
        x.wolves.length
          ? '<ul>' + x.wolves.map((o) => `<li>${esc(o.name)} <span>– ${esc(o.role)}${o.alive ? '' : ' ☠'}</span></li>`).join('') + '</ul>'
          : '<div class="muted">Không có sói nào.</div>'
      }</div>`;
    }
    if (x.masons) {
      extra += `<div class="extra-box"><h3>Thành viên Hội Kín</h3>${
        x.masons.length
          ? '<ul>' + x.masons.map((o) => `<li>🤝 ${esc(o.name)}${o.alive ? '' : ' ☠'}</li>`).join('') + '</ul>'
          : '<div class="muted">Hội chỉ có mình bạn.</div>'
      }</div>`;
    }
    const lv = state.game && state.game.lover;
    if (lv) extra += `<div class="extra-box"><h3>Người ấy của bạn</h3><div>${loveText(lv)}</div></div>`;
    return extra;
  }

  function loveText(lv) {
    return `❤ Bạn đang yêu <b>${esc(lv.name)}</b>${lv.alive ? '' : ' ☠'}. Một người chết thì người kia đi theo.`
      + (lv.mixed ? '<br><span class="note">Hai bạn khác phe → giờ là phe Cặp Đôi: thắng khi chỉ còn 2 bạn sống sót.</span>' : '');
  }

  // ---------- Đang chơi ----------
  const nameById = (id) => { const p = state.players.find((x) => x.id === id); return p ? p.name : '?'; };
  const PHASE = { night: '🌙 Đêm', witch: '🌙 Đêm', day: '☀️ Ngày', vote: '⚖️ Bỏ phiếu', verdict: '⚖️ Kết quả', hunter: '🎯 Thợ Săn', over: '🏁 Kết thúc' };

  function sendAct(data) {
    socket.emit('player:act', data, (res) => {
      if (!res || !res.ok) toast((res && res.error) || 'Không thực hiện được', true);
      else if (navigator.vibrate) navigator.vibrate(30);
    });
  }

  function optsHtml(pr, selected, cls = 'sel', attr = 'data-target') {
    const lock = pr.done && !pr.canChange;
    return '<div class="opts">'
      + pr.options.map((id) => `<button class="opt${id === selected ? ' ' + cls : ''}" ${attr}="${id}" ${lock ? 'disabled' : ''}>${esc(nameById(id))}</button>`).join('')
      + (pr.allowSkip ? `<button class="opt opt-skip${selected === 'skip' ? ' sel' : ''}" ${attr}="skip">${esc(pr.skipText || 'Khum vote 🙅')}</button>` : '')
      + '</div>';
  }

  function actionHtml(g, me) {
    const pr = g.prompt;
    if (!pr) {
      if (g.phase === 'over') return '<h3>Hết game</h3><p class="note">Chờ quản trò mở ván mới nha.</p>';
      if (!me.alive) return '<p class="note">Bạn đã đi bán muối 🧂 Ngồi xem, đừng tiết lộ gì nha.</p>';
      if (g.phase === 'night' || g.phase === 'witch') return '<div class="sleep"><div class="z">😴</div><p>Đang ngủ… chờ trời sáng.</p></div>';
      if (g.phase === 'day') return '<h3>Thảo luận</h3><p>Tìm ra sói. Hết giờ là vote.</p>';
      if (g.phase === 'hunter') return `<h3>🎯 Thợ Săn ${esc(g.hunterName || '')} đang chọn người bắn…</h3>`;
      if (g.phase === 'verdict') return '<p>Sắp tới đêm 🌙</p>';
      return '<p class="note">Chờ chút…</p>';
    }
    let h = `<h3>${esc(pr.title)}</h3>` + (pr.text ? `<p class="note">${esc(pr.text)}</p>` : '');
    switch (pr.type) {
      case 'cupid':
        if (pr.done) return h + `<div class="result love">💘 Đã ghép đôi: <b>${esc((pr.pairNames || []).join(' ❤ '))}</b></div>`;
        return h + '<div class="opts">'
          + pr.options.map((id) => `<button class="opt${cupidSel.includes(id) ? ' love-sel' : ''}" data-cupid="${id}">${esc(nameById(id))}${id === me.id ? ' (bạn)' : ''}</button>`).join('')
          + '</div>'
          + `<button class="btn block primary" data-cupid-go ${cupidSel.length === 2 ? '' : 'disabled'}>💘 Ghép đôi${cupidSel.length === 2 ? `: ${esc(nameById(cupidSel[0]))} ❤ ${esc(nameById(cupidSel[1]))}` : ` (${cupidSel.length}/2)`}</button>`;
      case 'pick':
        if (pr.cult) h += `<p class="note">🕯️ Giáo phái: ${esc(pr.cult.join(', '))}</p>`;
        if (pr.done) return h + `<div class="result good">✅ ${esc(pr.doneText || 'Đã chọn')}${pr.choice ? `: <b>${esc(nameById(pr.choice))}</b>` : ''}</div>`;
        return h + optsHtml(pr, pr.choice);
      case 'sorcerer':
        if (pr.done && pr.result) {
          return h + `<div class="result ${pr.result.isSeer ? 'wolf' : 'good'}">${esc(pr.result.name)} ${pr.result.isSeer ? 'CHÍNH LÀ Tiên Tri 🎯' : 'không phải Tiên Tri'}</div>`;
        }
        return h + optsHtml(pr, null);
      case 'ghost':
        if (pr.done) return h + `<div class="result good">👻 Đã gửi chữ “${esc(pr.letter || '')}”</div>`;
        return h + `<div class="ghost-row"><input id="ghostIn" class="field" maxlength="1" autocomplete="off" placeholder="A"><button class="btn primary" data-ghost>Gửi 👻</button></div>`;
      case 'seer':
        if (pr.done && pr.result) {
          return h + `<div class="result ${pr.result.isWolf ? 'wolf' : 'good'}">${esc(pr.result.name)} ${pr.result.isWolf ? 'là SÓI thiệt 🚩' : 'là người tốt ✅'}</div>`;
        }
        return h + optsHtml(pr, null);
      case 'wolf':
        h += `<div class="packlist">${pr.wolfVotes.map((w) => `<div>${w.elder ? '👑' : '🐺'} ${esc(w.name)}${w.me ? ' (bạn)' : ''}: <b>${w.target ? esc(w.target) : '…'}</b></div>`).join('')}</div>`;
        if (pr.done) return h + `<div class="result wolf">🐺 Chốt đơn: ${esc(pr.agreedName || '')}</div>`;
        return h + optsHtml(pr, pr.choice, 'wolf-sel') + '<p class="note">Đổi ý được cho tới khi cả bầy chốt cùng 1 người.</p>';
      case 'witch':
        if (pr.done) return h + '<p>🧪 Xong rồi, nhắm mắt lại.</p>';
        h += pr.victim ? `<p>Đêm nay sói cắn <b>${esc(pr.victim)}</b>${pr.victim2 ? ` và <b>${esc(pr.victim2)}</b> (thuốc chỉ cứu được ${esc(pr.victim)})` : ''}.</p>` : '<p>Đêm nay sói không cắn ai.</p>';
        h += '<p class="note">Mỗi lọ xài 1 lần thôi, mỗi đêm tối đa 1 lọ.</p>';
        if (witchMode === 'poison') {
          return h + '<p><b>Tặng thuốc độc cho ai?</b></p>' + optsHtml(pr, null, 'sel', 'data-poison')
            + '<button class="btn block ghost" data-witch="back">← Quay lại</button>';
        }
        return h + `<div class="row-btns">
          ${pr.canHeal ? `<button class="btn block" data-witch="heal">💚 Hồi sinh ${esc(pr.victim)}</button>` : ''}
          ${pr.canPoison ? '<button class="btn block danger" data-witch="poison">☠ Tặng thuốc độc…</button>' : ''}
          <button class="btn block ghost" data-witch="skip">Bỏ qua</button></div>`;
      case 'vote': {
        let sab = '';
        if (pr.sabotage) {
          sab = pr.sabotage.chosen
            ? `<div class="sabo"><b>🔀 Đã tráo phiếu</b><p class="note">Phiếu của <b>${esc(pr.sabotage.chosen)}</b> sẽ bị tráo theo phiếu của bạn.</p></div>`
            : `<div class="sabo"><b>🔀 Tráo phiếu (1 lần/ván)</b><p class="note">Chọn 1 người, phiếu của họ sẽ bị tráo thành giống phiếu của bạn.</p>
              <select id="saboSel"><option value="">— Không tráo —</option>${pr.sabotage.options.map((id) => `<option value="${id}" ${id === sabotageChoice ? 'selected' : ''}>${esc(nameById(id))}</option>`).join('')}</select></div>`;
        }
        return h + optsHtml(pr, pr.choice) + sab;
      }
      case 'hunter':
        return h + optsHtml(pr, null);
      default:
        return h;
    }
  }

  function renderGame() {
    show('gameView');
    const g = state.game;
    const me = state.me;
    const role = byId[me.role];
    document.body.classList.add(g.phase === 'night' || g.phase === 'witch' ? 'night' : 'day');
    $('gPhase').textContent = g.phase === 'over' ? PHASE.over : `${PHASE[g.phase]} ${g.day}`;
    $('gMe').textContent = me.name;
    $('gDead').hidden = me.alive || g.phase === 'over';
    $('gTitle').textContent = g.announce ? g.announce.title : '';
    $('gLines').innerHTML = (g.announce ? g.announce.lines : []).map((l) => `<li>${esc(l)}</li>`).join('');

    // ---- Hiệu ứng theo diễn biến ----
    const isNight = g.phase === 'night' || g.phase === 'witch';
    const sceneKey = g.phase === 'over' ? 'over' : isNight ? `night${g.day}` : g.phase === 'vote' ? `vote${g.day}` : g.phase === 'day' ? `day${g.day}` : null;
    if (sceneKey && FX.changed('scene', sceneKey, false)) {
      if (sceneKey.startsWith('night')) FX.phase('night', 'moon', `Đêm ${g.day}`, 'Cả làng đi ngủ…');
      else if (sceneKey.startsWith('day')) FX.phase('day', '☀️', `Ngày ${g.day}`, 'Trời sáng rồi, dậy thôi!');
      else if (sceneKey.startsWith('vote')) FX.phase('vote', '⚖️', 'Bỏ phiếu', 'Ai phải ra đảo hôm nay?');
    }
    if (FX.changed('announce', g.announce ? g.announce.title + g.announce.lines.join('|') : '', false)) FX.stagger($('gLines'), 160);
    if (FX.changed('alive', me.alive, true) && !me.alive) {
      FX.flash();
      FX.replay($('gDead'), 'fx-shake', 600);
      if (navigator.vibrate) navigator.vibrate([300, 100, 300]);
    }

    let vh = '';
    if (g.progress) vh = `<p class="note">Đã vote: ${g.progress.done}/${g.progress.total}</p>`;
    if (g.lastVote) {
      vh = g.lastVote.tally.map((t) => `<div class="vt-row"><span>${esc(t.name)}</span><b>${t.count} vote</b></div>`).join('')
        + `<p class="note">${g.lastVote.list.map((v) => `${esc(v.from)} → ${v.to ? esc(v.to) : 'khum vote'}`).join(' · ')}</p>`;
    }
    const lv = g.lover;
    $('gLove').hidden = !lv;
    if (lv) $('gLove').innerHTML = loveText(lv);
    if (g.phase === 'over') {
      const won = g.winner === (g.myTeam || role.team);
      const title = {
        wolf: '🐺 Team Sói thắng!', village: '🏡 Dân Làng thắng!', love: '💘 Cặp Đôi thắng!',
        vampire: '🧛 Ma Cà Rồng thắng!', cult: '🕯️ Giáo Phái thắng!', tanner: '🪢 Kẻ Chán Đời thắng!',
      }[g.winner];
      vh = `<div class="winner">${title}</div>
        <p class="note" style="text-align:center">${won ? 'Bạn thắng 🎉' : 'Bạn thua rồi 🥲'}</p>` + vh;
      if (FX.changed('over', g.winner + state.round, false)) {
        if (won) { FX.confetti(110); FX.phase('over', '🏆', 'Bạn thắng!', title); }
        else { FX.phase('vote', '🥲', 'Bạn thua rồi', title); }
      }
    }
    $('gVotes').innerHTML = vh;

    const act = $('gAction');
    if (!(document.activeElement && ['saboSel', 'ghostIn'].includes(document.activeElement.id))) {
      act.innerHTML = actionHtml(g, me);
      const pr = g.prompt;
      if (FX.changed('prompt', pr ? `${g.step}|${pr.type}|${pr.title}|${!!pr.done}` : `none${g.phase}`, false)) {
        FX.replay(act, 'fx-in');
        const o = act.querySelector('.opts');
        if (o) FX.stagger(o, 45);
      }
    }
    act.className = 'panel g-box' + (g.prompt ? '' : ' idle');
    act.hidden = false;

    // Thông tin riêng: tin nhắn bí mật, sổ soi, giáo phái…
    let info = '';
    const notes = g.notes || [];
    if (notes.length) info += notes.map((x) => `<div class="secret-note">${esc(x.text)}</div>`).join('');
    const row = (l, r, bad) => `<div class="vt-row"><span>${l}</span><b style="color:${bad ? '#ff8a7a' : '#8fd9a0'}">${r}</b></div>`;
    if (g.seerLog && g.seerLog.length) {
      info += '<h3>🔮 Sổ check var</h3>' + g.seerLog.map((r) => row(`Đêm ${r.day}: ${esc(r.name)}`, r.isWolf ? 'Sói 🚩' : 'Người tốt ✅', r.isWolf)).join('');
    }
    if (g.sorcLog && g.sorcLog.length) {
      info += '<h3>🪄 Sổ săn Tiên Tri</h3>' + g.sorcLog.map((r) => row(`Đêm ${r.day}: ${esc(r.name)}`, r.isSeer ? 'Tiên Tri 🎯' : 'Không phải', !r.isSeer)).join('');
    }
    if (g.insomLog && g.insomLog.length) {
      info += '<h3>👁️ Đêm qua có ai ghé?</h3>' + g.insomLog.map((r) => row(`Đêm ${r.day}`, r.visited ? 'Có người ghé 👀' : 'Yên tĩnh 😴', r.visited)).join('');
    }
    if (g.cult) {
      info += '<h3>🕯️ Giáo phái của bạn</h3><p class="note">' + g.cult.map((c) => `${esc(c.name)}${c.alive ? '' : ' ☠'}`).join(', ') + '</p>';
    }
    if (notes.length > shownNotes && navigator.vibrate) navigator.vibrate([200, 100, 200]);
    shownNotes = notes.length;
    $('gSeer').hidden = !info;
    $('gSeer').innerHTML = info;

    const deadNow = state.players.filter((p) => p.hasRole && !p.alive).map((p) => p.id);
    const newlyDead = deadSeen ? deadNow.filter((id) => !deadSeen.includes(id)) : [];
    deadSeen = deadNow;
    $('gRoster').innerHTML = state.players.filter((p) => p.hasRole).map((p) => {
      const showRole = p.role && (p.id !== me.id || g.phase === 'over');
      const r = showRole ? byId[p.role] : null;
      return `<li class="${p.id === me.id ? 'me' : ''}${p.alive ? '' : ' dead'}${newlyDead.includes(p.id) ? ' just-dead' : ''}">${p.alive ? '' : '☠ '}${esc(p.name)}${r ? ` <span class="r">· ${esc(r.name)}</span>` : ''}</li>`;
    }).join('');
    tick();
  }

  function tick() {
    const el = $('gTimer');
    if (!gameEnd) { el.textContent = ''; return; }
    const sec = Math.max(0, Math.ceil((gameEnd - Date.now()) / 1000));
    el.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    el.classList.toggle('low', sec <= 10);
  }
  setInterval(tick, 250);

  $('gAction').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const pr = state && state.game && state.game.prompt;
    if (!pr) return;
    if (b.dataset.cupid) {
      const id = b.dataset.cupid;
      cupidSel = cupidSel.includes(id) ? cupidSel.filter((x) => x !== id) : [...cupidSel, id].slice(-2);
      render();
    } else if ('ghost' in b.dataset) {
      const letter = ($('ghostIn').value || '').trim();
      if (!letter) return toast('Nhập 1 chữ cái đã nha', true);
      sendAct({ letter });
    } else if ('cupidGo' in b.dataset) {
      if (cupidSel.length === 2 && confirm(`Ghép ${nameById(cupidSel[0])} ❤ ${nameById(cupidSel[1])}?`)) sendAct({ pair: cupidSel });
    } else if (b.dataset.target) {
      const t = b.dataset.target;
      if (['pick', 'seer', 'sorcerer', 'hunter'].includes(pr.type) && t !== 'skip'
        && !confirm(`Chọn ${nameById(t)}?`)) return;
      const data = { target: t };
      if (pr.type === 'hunter' && t === 'skip') data.target = null;
      if (pr.type === 'vote' && sabotageChoice) data.sabotage = sabotageChoice;
      sendAct(data);
    } else if (b.dataset.poison) {
      if (confirm(`Đầu độc ${nameById(b.dataset.poison)}?`)) sendAct({ poison: b.dataset.poison });
    } else if (b.dataset.witch) {
      const w = b.dataset.witch;
      if (w === 'poison') { witchMode = 'poison'; render(); }
      else if (w === 'back') { witchMode = 'main'; render(); }
      else if (w === 'heal') sendAct({ heal: true });
      else sendAct({});
    }
  });
  $('gAction').addEventListener('change', (e) => {
    if (e.target.id !== 'saboSel') return;
    sabotageChoice = e.target.value;
    const pr = state.game && state.game.prompt;
    if (pr && pr.choice && pr.choice !== 'skip' && sabotageChoice) sendAct({ target: pr.choice, sabotage: sabotageChoice });
    e.target.blur();
  });

  $('myCardBtn').addEventListener('click', () => {
    const role = byId[state.me.role];
    $('modalImg').src = cardUrl(role.id);
    $('modalInfo').innerHTML = `<div class="panel g-box"><h2>${esc(role.name)}</h2><span class="chip" style="color:${TEAMS[role.team].color};justify-self:start">${TEAMS[role.team].name}</span><p>${esc(role.desc)}</p>${extrasHtml()}</div>`;
    $('cardModal').hidden = false;
  });
  $('cardModal').addEventListener('click', (e) => {
    if (e.target.id === 'cardModal' || e.target.id === 'modalClose') $('cardModal').hidden = true;
  });
})();
