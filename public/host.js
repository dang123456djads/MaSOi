(() => {
  const { ROLES, TEAMS, byId, emptyCounts, suggest } = window.MaSoi;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };

  const socket = io();
  let state = null;          // dữ liệu phòng từ server
  let session = store.get('masoi.host');  // { code, hostToken }
  let counts = emptyCounts();
  let manual = false;        // quản trò đã tự chỉnh bộ vai chưa
  let reveal = false;        // hiện vai trên màn hình quản trò
  let bases = [];
  let gameEnd = null;        // thời điểm hết giờ của bước hiện tại
  let lastNarr = null;       // lời dẫn đã đọc gần nhất (null = chưa nhận lần nào)

  // ---------- Giọng đọc ----------
  let tts = store.get('masoi.tts');
  if (tts === null) tts = true;
  const hasSpeech = 'speechSynthesis' in window;
  // Chỉ dùng giọng tiếng Việt, ưu tiên giọng tự nhiên (Edge: HoaiMy / NamMinh)
  function viVoice() {
    if (!hasSpeech) return null;
    const vi = speechSynthesis.getVoices().filter((v) => /^vi/i.test(v.lang));
    return vi.find((v) => /natural|online|hoaimy/i.test(v.name)) || vi[0] || null;
  }
  function speak(text) {
    if (!tts || !hasSpeech || !text) return;
    const v = viVoice();
    if (!v) return; // không đọc bằng giọng nước ngoài
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'vi-VN';
    u.voice = v;
    u.rate = 1;
    speechSynthesis.speak(u);
  }
  if (hasSpeech) speechSynthesis.onvoiceschanged = () => render();

  // ---------- Tiện ích ----------
  let toastTimer;
  function toast(msg, isErr) {
    const t = $('toast');
    t.textContent = msg;
    t.className = 'toast show' + (isErr ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = 'toast'; }, 2800);
  }
  const sum = (c) => Object.values(c).reduce((a, b) => a + b, 0);
  const saveCounts = () => state && store.set('masoi.counts.' + state.code, { counts, manual });

  // ---------- Kết nối ----------
  function createRoom() {
    socket.emit('host:create', null, (res) => {
      if (!res || !res.ok) return toast('Không tạo được phòng', true);
      session = { code: res.code, hostToken: res.hostToken };
      store.set('masoi.host', session);
      loadCounts(res.code);
    });
  }

  function loadCounts(code) {
    const saved = store.get('masoi.counts.' + code);
    if (saved && saved.counts) {
      counts = Object.assign(emptyCounts(), saved.counts);
      manual = !!saved.manual;
    } else {
      counts = emptyCounts();
      manual = false;
    }
  }

  socket.on('connect', () => {
    if (session && session.code) {
      socket.emit('host:resume', session, (res) => {
        if (res && res.ok) loadCounts(res.code);
        else createRoom();
      });
    } else {
      createRoom();
    }
  });
  socket.on('disconnect', () => toast('Mất kết nối máy chủ, đang thử lại…', true));

  socket.on('host:state', (s) => {
    const codeChanged = !state || state.code !== s.code;
    const g = s.game;
    gameEnd = g && g.remain != null ? Date.now() + g.remain : null;
    if (g && g.narrId !== lastNarr) {
      if (lastNarr !== null) speak(g.narration);
      lastNarr = g.narrId;
    }
    if (!g) lastNarr = 0;
    state = s;
    if (codeChanged) updateQr();
    const n = s.players.length;
    if (!manual && s.phase === 'lobby' && sum(counts) !== n) {
      counts = suggest(n);
      saveCounts();
    }
    render();
  });

  // ---------- QR ----------
  fetch('/api/info').then((r) => r.json()).then((info) => {
    bases = info.bases || [];
    const sel = $('addrSelect');
    sel.innerHTML = bases.map((b, i) => `<option value="${i}">${esc(b)}</option>`).join('');
    const savedBase = store.get('masoi.base');
    const idx = bases.indexOf(savedBase);
    sel.value = String(idx >= 0 ? idx : 0);
    $('addrRow').hidden = bases.length <= 1;
    updateQr();
  });
  $('addrSelect').addEventListener('change', () => {
    store.set('masoi.base', bases[Number($('addrSelect').value)]);
    updateQr();
  });

  function joinUrl() {
    if (!state || !bases.length) return '';
    const base = bases[Number($('addrSelect').value) || 0] || location.origin;
    return `${base}/play?room=${state.code}`;
  }

  function updateQr() {
    const url = joinUrl();
    if (!url) return;
    const src = '/api/qr?text=' + encodeURIComponent(url);
    $('qrImg').src = src;
    $('qrBig').src = src;
    $('joinUrl').textContent = url;
    $('joinUrl').href = url;
    $('roomCode').textContent = state.code;
    $('roomCodeBig').textContent = state.code;
    if (/localhost|127\.0\.0\.1/.test(url)) {
      toast('Không tìm thấy mạng Wi-Fi/LAN – điện thoại sẽ không vào được', true);
    }
  }

  $('qrBox').addEventListener('click', () => { $('qrOverlay').hidden = false; });
  $('qrOverlay').addEventListener('click', () => { $('qrOverlay').hidden = true; });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $('qrOverlay').hidden = true;
      document.querySelectorAll('.card-preview').forEach((el) => el.remove());
    }
  });
  $('copyBtn').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(joinUrl()); toast('Đã sao chép đường dẫn'); }
    catch { toast('Không sao chép được', true); }
  });

  // ---------- Hành động ----------
  $('newRoomBtn').addEventListener('click', () => {
    if (state && state.players.length && !confirm('Tạo phòng mới? Người chơi hiện tại sẽ phải quét lại mã.')) return;
    store.del('masoi.host');
    session = null;
    createRoom();
  });

  $('lockToggle').addEventListener('change', (e) => socket.emit('host:lock', { locked: e.target.checked }));

  $('suggestBtn').addEventListener('click', () => {
    counts = suggest(state ? state.players.length : 0);
    manual = false;
    saveCounts();
    render();
  });

  $('assignBtn').addEventListener('click', () => {
    if (state.phase === 'assigned' && !confirm('Chia lại vai cho tất cả mọi người?')) return;
    socket.emit('host:assign', { counts }, (res) => {
      if (!res || !res.ok) return toast((res && res.error) || 'Không phân vai được', true);
      toast('Đã phân vai! Mọi người xem điện thoại.');
    });
  });

  $('resetBtn').addEventListener('click', () => {
    if (!confirm('Kết thúc ván và về sảnh chờ? Vai của mọi người sẽ bị xoá.')) return;
    socket.emit('host:reset');
  });

  $('revealBtn').addEventListener('click', () => { reveal = !reveal; render(); });

  // ---------- Quản trò tự động ----------
  const savedSettings = store.get('masoi.settings');
  if (savedSettings) {
    $('setDiscuss').value = savedSettings.discussSec;
    $('setVote').value = savedSettings.voteSec;
    $('setNight').value = savedSettings.nightSec;
    $('setReveal').checked = savedSettings.revealOnDeath;
  }
  $('startBtn').addEventListener('click', () => {
    const settings = {
      discussSec: Number($('setDiscuss').value),
      voteSec: Number($('setVote').value),
      nightSec: Number($('setNight').value),
      revealOnDeath: $('setReveal').checked,
    };
    store.set('masoi.settings', settings);
    lastNarr = 0; // để đọc lời dẫn đầu tiên
    speak(' '); // mở khoá giọng đọc nhờ thao tác bấm
    socket.emit('host:start', { settings }, (res) => {
      if (!res || !res.ok) toast((res && res.error) || 'Không bắt đầu được', true);
    });
  });
  $('skipBtn').addEventListener('click', () => socket.emit('host:skip'));
  $('stopBtn').addEventListener('click', () => {
    if (confirm('Dừng ván đang chơi? Vai vẫn giữ nguyên.')) socket.emit('host:stop');
  });
  $('newGameBtn').addEventListener('click', () => {
    socket.emit('host:reset');
  });
  $('ttsBtn').addEventListener('click', () => {
    tts = !tts;
    store.set('masoi.tts', tts);
    if (!tts && hasSpeech) speechSynthesis.cancel();
    else if (state && state.game) speak(state.game.narration);
    render();
  });

  setInterval(() => {
    if (!gameEnd) return;
    const sec = Math.max(0, Math.ceil((gameEnd - Date.now()) / 1000));
    const el = $('stageTimer');
    el.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    el.classList.toggle('low', sec <= 10);
  }, 250);

  const PHASE_LABEL = {
    night: 'Ban đêm', witch: 'Ban đêm', day: 'Thảo luận', vote: 'Vote',
    verdict: 'Kết quả vote', hunter: 'Thợ Săn', over: 'Hết game',
  };

  function renderGame() {
    const g = state.game;
    document.body.classList.toggle('in-game', !!g);
    $('stage').hidden = !g;
    if (!g) return;
    $('stage').className = 'panel stage ' + g.phase;
    const isNight = g.phase === 'night' || g.phase === 'witch';
    $('stagePhase').textContent = g.phase === 'over' ? PHASE_LABEL.over
      : isNight ? `Đêm ${g.day}` : `Ngày ${g.day} · ${PHASE_LABEL[g.phase]}`;
    $('stageTitle').textContent = g.announce ? g.announce.title : '';
    $('stageLines').innerHTML = (g.announce ? g.announce.lines : []).map((l) => `<li>${esc(l)}</li>`).join('');
    $('stageNarr').textContent = g.narration ? '🗣 ' + g.narration : '';
    if (!gameEnd) $('stageTimer').textContent = '';

    const pg = g.progress;
    $('stageProgress').hidden = !pg;
    if (pg) {
      $('stageProgress').innerHTML = `Đã vote: <b>${pg.done}/${pg.total}</b><div class="bar"><i style="width:${pg.total ? (pg.done / pg.total) * 100 : 0}%"></i></div>`;
    }

    const lv = g.lastVote;
    $('stageVotes').hidden = !lv;
    if (lv) {
      const max = Math.max(1, ...lv.tally.map((t) => t.count));
      $('stageVotes').innerHTML = (lv.tally.length
        ? lv.tally.map((t) => `<div class="vrow"><b>${esc(t.name)}</b><div class="vbar" style="width:${(t.count / max) * 100}%"></div><span>${t.count}</span></div>`).join('')
        : '<div class="muted">Không ai vote ai 😶</div>')
        + `<div class="vlist">${lv.list.map((v) => `${esc(v.from)} → ${v.to ? esc(v.to) : '<i>khum vote</i>'}`).join(' · ')}</div>`;
    }

    const sc = g.secret;
    $('stageSecret').hidden = !reveal || g.phase === 'over';
    if (reveal && sc) {
      $('stageSecret').innerHTML = `<div><b>Bí mật (chỉ quản trò)</b></div>
        ${sc.lovers ? `<div>💘 Cặp Đôi: <b>${esc(sc.lovers.join(' ❤ '))}</b>${sc.loversMixed ? ' (khác phe → phe Cặp Đôi)' : ''}</div>` : ''}
        <div>Sói: ${sc.wolfVotes.length ? esc(sc.wolfVotes.join(', ')) : '—'} ${sc.wolfTarget ? '⇒ cắn <b>' + esc(sc.wolfTarget) + '</b>' : ''}</div>
        <div>Bảo Vệ: ${esc(sc.guard || '—')} · Tiên Tri soi: ${esc(sc.seer || '—')} · Phù Thủy: ${esc(sc.witch || '—')}</div>
        <div>Thuốc còn: ${sc.potions.heal ? 'hồi sinh ' : ''}${sc.potions.poison ? 'độc' : ''}${!sc.potions.heal && !sc.potions.poison ? 'hết' : ''} · Phá Hoại ${sc.sabotageUsed ? 'đã' : 'chưa'} đổi phiếu</div>`;
    }

    const over = g.phase === 'over';
    $('skipBtn').hidden = over;
    $('stopBtn').hidden = over;
    $('newGameBtn').hidden = !over;
    $('ttsBtn').textContent = tts ? '🔊 Đang đọc to' : '🔇 Đã tắt tiếng';
    const hint = $('voiceHint');
    if (!hasSpeech) { hint.hidden = false; hint.textContent = 'Trình duyệt không hỗ trợ đọc to.'; }
    else if (tts && !viVoice()) {
      hint.hidden = false;
      hint.textContent = '⚠ Trình duyệt này không có giọng tiếng Việt nên đang tắt đọc to. Hãy mở trang quản trò bằng Microsoft Edge (có giọng HoaiMy/NamMinh), hoặc cài: Cài đặt Windows → Thời gian & ngôn ngữ → Giọng nói → Thêm giọng → Tiếng Việt.';
    } else {
      hint.hidden = false;
      hint.textContent = `Giọng đọc: ${viVoice().name}`;
    }
  }

  $('playerList').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.dataset.id;
    const p = state.players.find((x) => x.id === id);
    if (!p) return;
    if (btn.dataset.act === 'kick') {
      if (confirm(`Mời "${p.name}" ra khỏi phòng?`)) socket.emit('host:kick', { id });
    } else if (btn.dataset.act === 'dead') {
      socket.emit('host:toggleDead', { id });
    }
  });

  $('roleList').addEventListener('click', (e) => {
    const img = e.target.closest('img[data-role]');
    if (img) return previewCard(img.dataset.role);
    const btn = e.target.closest('button[data-delta]');
    if (!btn) return;
    const r = byId[btn.dataset.role];
    const step = r.step || 1;
    const next = counts[r.id] + Number(btn.dataset.delta) * step;
    if (next < 0 || (r.max && next > r.max)) return;
    counts[r.id] = next;
    manual = true;
    saveCounts();
    render();
  });

  function previewCard(id) {
    const el = document.createElement('div');
    el.className = 'card-preview';
    el.innerHTML = `<img src="/cards/${id}.webp" alt="${esc(byId[id].name)}">`;
    el.addEventListener('click', () => el.remove());
    document.body.appendChild(el);
  }

  // ---------- Hiển thị ----------
  function render() {
    if (!state) return;
    const n = state.players.length;
    const assigned = state.phase === 'assigned';

    const g = state.game;
    $('phaseBadge').textContent = g ? `Ván ${state.round} – ${g.phase === 'over' ? 'Kết thúc' : 'Đang chơi'}` : assigned ? `Ván ${state.round} – Đã phân vai` : 'Sảnh chờ';
    $('phaseBadge').className = 'phase' + (assigned ? ' assigned' : '');
    $('lockToggle').checked = state.locked;
    $('playerCount').textContent = n;
    $('emptyPlayers').hidden = n > 0;
    $('revealBtn').hidden = !assigned;
    $('revealLabel').textContent = reveal ? 'Ẩn vai' : 'Hiện vai';

    // Người chơi
    $('playerList').innerHTML = state.players.map((p, i) => {
      const role = p.role && byId[p.role];
      const publicRole = g && role && (g.phase === 'over' || (!p.alive && g.settings.revealOnDeath));
      const show = assigned && role && (reveal || publicRole);
      const thumb = show
        ? `<img class="thumb" src="/cards/${role.id}.webp" alt="">`
        : `<div class="thumb"></div>`;
      let sub;
      if (show) sub = `<span class="role-name" style="color:${TEAMS[role.team].color}">${esc(role.name)}</span>`;
      else if (assigned && role) sub = `<span class="role-name muted">Đã nhận vai</span>`;
      else if (assigned) sub = `<span class="role-name muted">Vào sau – chưa có vai</span>`;
      else sub = `<span class="role-name muted">${p.connected ? 'Đang chờ' : 'Mất kết nối'}</span>`;
      const voteMark = g && g.votes && p.alive && p.role
        ? (g.votes[p.id] ? `<span class="vote-mark">✓ đã vote${reveal ? ': ' + esc(g.votes[p.id]) : ''}</span>` : '<span class="vote-mark muted">… đang suy nghĩ</span>')
        : '';
      if (g && !p.alive && p.role) sub += ' <span class="role-name muted">🧂 đi bán muối</span>';
      const deadBtn = assigned && role && !g
        ? `<button class="btn small" data-act="dead" data-id="${p.id}">${p.alive ? 'Loại' : 'Hồi sinh'}</button>`
        : '';
      return `<li class="player${p.alive ? '' : ' dead'}">
        <span class="idx">${i + 1}</span>
        ${thumb}
        <div class="info">
          <div class="name"><span class="dot${p.connected ? ' on' : ''}" title="${p.connected ? 'Đang kết nối' : 'Mất kết nối'}"></span> ${esc(p.name)}</div>
          ${sub} ${voteMark}
        </div>
        <div class="acts">
          ${deadBtn}
          <button class="btn icon danger" data-act="kick" data-id="${p.id}" title="Mời ra khỏi phòng" aria-label="Mời ra khỏi phòng">✕</button>
        </div>
      </li>`;
    }).join('');

    // Tóm tắt còn sống
    if (assigned) {
      const live = state.players.filter((p) => p.role && p.alive);
      let html = `<span>Còn sống: <b>${live.length}</b></span>`;
      if (reveal) {
        const w = live.filter((p) => byId[p.role].team === 'wolf').length;
        html += `<span style="color:${TEAMS.wolf.color}">Phe Sói: <b>${w}</b></span>`;
        html += `<span style="color:${TEAMS.village.color}">Phe Dân: <b>${live.length - w}</b></span>`;
      }
      $('aliveSummary').innerHTML = html;
    }
    $('aliveSummary').hidden = !assigned;
    $('autoPanel').hidden = !assigned || !!g;

    // Bộ vai
    $('roleList').innerHTML = ROLES.map((r) => {
      const c = counts[r.id];
      const team = TEAMS[r.team];
      return `<li class="role${c ? ' active' : ''}">
        <img src="/cards/${r.id}.webp" alt="${esc(r.name)}" data-role="${r.id}" title="${esc(r.desc)}">
        <div>
          <div class="r-name">${esc(r.name)}</div>
          <div class="r-team" style="color:${team.color}">${team.name}${r.step === 2 ? ' · đi theo cặp' : ''}</div>
        </div>
        <div class="stepper">
          <button class="btn icon" data-role="${r.id}" data-delta="-1" ${c <= 0 ? 'disabled' : ''} aria-label="Bớt ${esc(r.name)}">−</button>
          <output>${c}</output>
          <button class="btn icon" data-role="${r.id}" data-delta="1" ${r.max && c >= r.max ? 'disabled' : ''} aria-label="Thêm ${esc(r.name)}">+</button>
        </div>
      </li>`;
    }).join('');

    const total = sum(counts);
    const ti = $('totalInfo');
    if (n === 0) {
      ti.textContent = `Đã chọn ${total} vai · chưa có người chơi`;
      ti.className = 'total-info muted';
    } else if (total === n) {
      ti.textContent = `✓ ${total} vai cho ${n} người chơi`;
      ti.className = 'total-info ok';
    } else {
      const d = n - total;
      ti.textContent = `${total} vai / ${n} người chơi – cần ${d > 0 ? 'thêm' : 'bớt'} ${Math.abs(d)} vai`;
      ti.className = 'total-info bad';
    }
    const btn = $('assignBtn');
    btn.disabled = n === 0 || total !== n;
    btn.textContent = assigned ? 'Phân vai lại' : 'Phân vai';
    $('resetBtn').hidden = !assigned;

    // Thứ tự gọi đêm
    if (assigned) {
      const inPlay = ROLES.filter((r) => r.night && state.players.some((p) => p.role === r.id))
        .sort((a, b) => a.night - b.night);
      $('nightList').innerHTML = inPlay.length
        ? inPlay.map((r) => {
          const who = reveal
            ? ' <span class="muted">(' + state.players.filter((p) => p.role === r.id)
              .map((p) => esc(p.name) + (p.alive ? '' : ' ☠')).join(', ') + ')</span>'
            : '';
          return `<li><b>${esc(r.name)}</b>: ${esc(r.call)}${who}</li>`;
        }).join('')
        : '<li class="muted">Không có vai nào hoạt động ban đêm.</li>';
    }
    $('nightPanel').hidden = !assigned || !!g;
    renderGame();
  }
})();
