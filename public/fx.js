// Hiệu ứng dùng chung cho trang người chơi và quản trò.
// Mọi hiệu ứng tự tắt khi máy bật "giảm chuyển động" (prefers-reduced-motion).
(function (root) {
  const reduced = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const keys = {};

  // Chạy fn khi giá trị key đổi (lần đầu chỉ ghi nhận, không chạy nếu skipFirst)
  function changed(name, value, skipFirst) {
    const had = name in keys;
    const prev = keys[name];
    keys[name] = value;
    if (!had) return !skipFirst;
    return prev !== value;
  }

  // Chạy lại một animation CSS trên phần tử
  function replay(el, cls, ms) {
    if (!el || reduced()) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    if (ms) setTimeout(() => el.classList.remove(cls), ms);
  }

  // Tia sáng bắn ra từ tâm phần tử
  function burst(el, color, count = 18) {
    if (!el || reduced()) return;
    const r = el.getBoundingClientRect();
    const layer = document.createElement('div');
    layer.className = 'fx-burst';
    layer.style.left = r.left + r.width / 2 + 'px';
    layer.style.top = r.top + r.height / 2 + 'px';
    layer.style.setProperty('--c', color || '#e9b65c');
    let html = '<i class="fx-ring"></i>';
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-.2, .2);
      const d = rand(r.width * .45, r.width * .95);
      html += `<b style="--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;--s:${rand(.5, 1.3)};--d:${rand(0, .12)}s"></b>`;
    }
    layer.innerHTML = html;
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 1400);
  }

  // Pháo giấy rơi khắp màn hình
  function confetti(count = 90, colors) {
    if (reduced()) return;
    const cs = colors || ['#e9b65c', '#d9443c', '#6cc07a', '#7aa8ff', '#ff7eb6', '#b06cff', '#fff3d6'];
    const layer = document.createElement('div');
    layer.className = 'fx-confetti';
    let html = '';
    for (let i = 0; i < count; i++) {
      html += `<i style="left:${rand(0, 100)}%;background:${cs[i % cs.length]};--r:${rand(-540, 540)}deg;--dx:${rand(-80, 80)}px;animation-delay:${rand(0, .9)}s;animation-duration:${rand(2.2, 3.6)}s;width:${rand(6, 11)}px;height:${rand(10, 18)}px"></i>`;
    }
    layer.innerHTML = html;
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 5000);
  }

  // Màn chuyển cảnh: đêm / ngày / vote / hết game
  function phase(mode, icon, title, sub) {
    if (reduced()) return;
    const old = document.querySelector('.fx-phase');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'fx-phase ' + mode;
    let stars = '';
    if (mode === 'night') {
      for (let i = 0; i < 40; i++) stars += `<s style="left:${rand(0, 100)}%;top:${rand(0, 70)}%;animation-delay:${rand(0, 1)}s;transform:scale(${rand(.4, 1.2)})"></s>`;
    }
    // Đêm: vẽ mặt trăng tròn có miệng hố, quầng sáng và mây trôi
    const art = icon === 'moon'
      ? '<div class="fx-moon"><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i></div><div class="fx-cloud a"></div><div class="fx-cloud b"></div>'
      : icon;
    el.innerHTML = `${stars}<div class="fx-phase-box"><div class="fx-phase-icon">${art}</div><div class="fx-phase-title">${title}</div>${sub ? `<div class="fx-phase-sub">${sub}</div>` : ''}</div>`;
    el.addEventListener('click', () => el.remove());
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  // Chớp màn hình (chết, bị cắn…)
  function flash(color = 'rgba(217,68,60,.55)') {
    if (reduced()) return;
    const el = document.createElement('div');
    el.className = 'fx-flash';
    el.style.background = `radial-gradient(circle at 50% 50%, transparent 30%, ${color})`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  // Cho các phần tử con xuất hiện lần lượt
  function stagger(parent, step = 90) {
    if (!parent || reduced()) return;
    [...parent.children].forEach((c, i) => {
      c.classList.remove('fx-in');
      void c.offsetWidth;
      c.style.animationDelay = i * step + 'ms';
      c.classList.add('fx-in');
    });
  }

  root.FX = { changed, replay, burst, confetti, phase, flash, stagger, reduced };
})(typeof self !== 'undefined' ? self : this);
