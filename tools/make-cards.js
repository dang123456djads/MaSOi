// Vẽ toàn bộ lá bài dạng SVG vào public/cards/<id>.svg
// Chạy lại khi đổi tên/mô tả vai:  node tools/make-cards.js
const fs = require('fs');
const path = require('path');
const { ROLES, TEAMS } = require('../public/roles.js');

const OUT = path.join(__dirname, '..', 'public', 'cards');
const W = 300;
const H = 500;
const FONT = "'Be Vietnam Pro','Segoe UI',Roboto,Arial,sans-serif";

// Bảng màu theo phe: nền đậm, nền nhạt, màu nhấn, màu sáng
const PAL = {
  village: { bg1: '#1d3b2a', bg2: '#0b1610', a: '#7fd18f', l: '#e2f7e5', d: '#0f2418' },
  wolf: { bg1: '#4a1418', bg2: '#140607', a: '#ef5b4f', l: '#ffd9d3', d: '#2a0a0c' },
  vampire: { bg1: '#36184f', bg2: '#0e0617', a: '#b98aff', l: '#efe2ff', d: '#1d0d2b' },
  cult: { bg1: '#4a3010', bg2: '#140c03', a: '#f2b24c', l: '#ffefcf', d: '#2a1a06' },
  tanner: { bg1: '#2c333b', bg2: '#0c0e11', a: '#b5c0cc', l: '#eef2f6', d: '#181c21' },
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function wrap(text, max) {
  const words = text.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------- Các biểu tượng (vẽ trong ô 200x200) ----------
const wolfHead = (c, s = 1, x = 0, y = 0) => `
  <g transform="translate(${x} ${y}) scale(${s})">
    <path d="M100 36 L74 14 L64 66 L42 90 L50 112 L72 146 L100 178 L128 146 L150 112 L158 90 L136 66 L126 14 Z" fill="${c.d}" stroke="${c.a}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M74 14 L80 58 L64 66 Z M126 14 L120 58 L136 66 Z" fill="${c.a}" opacity=".55"/>
    <path d="M72 96 L92 104 L74 110 Z M128 96 L108 104 L126 110 Z" fill="#ffe46b"/>
    <path d="M100 118 L100 150 M86 160 Q100 172 114 160" stroke="${c.a}" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M90 146 L100 156 L110 146 Z" fill="${c.l}"/>
    <path d="M58 118 L40 124 M60 128 L44 138 M142 118 L160 124 M140 128 L156 138" stroke="${c.a}" stroke-width="3" stroke-linecap="round" opacity=".7"/>
  </g>`;

const ICONS = {
  'ma-soi': (c) => `<circle cx="150" cy="40" r="26" fill="${c.l}" opacity=".85"/><circle cx="160" cy="34" r="22" fill="${c.bg2}" opacity=".0"/>${wolfHead(c)}`,
  'soi-truong-lao': (c) => `${wolfHead(c, 0.9, 10, 26)}
    <path d="M62 34 L72 6 L88 26 L100 2 L112 26 L128 6 L138 34 Z" fill="#f5c542" stroke="#8a6512" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="100" cy="24" r="5" fill="${c.a}"/><rect x="62" y="34" width="76" height="9" rx="3" fill="#f5c542" stroke="#8a6512" stroke-width="3"/>`,
  'soi-con': (c) => `${wolfHead(c, 0.68, 32, 8)}
    <g fill="${c.a}" transform="translate(118 128)"><ellipse cx="30" cy="40" rx="22" ry="18"/><circle cx="8" cy="14" r="8"/><circle cx="24" cy="4" r="8"/><circle cx="42" cy="6" r="8"/><circle cx="56" cy="20" r="8"/></g>`,
  'dan-lang': (c) => `
    <path d="M30 100 L100 40 L170 100 Z" fill="${c.a}" stroke="${c.d}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="46" y="98" width="108" height="78" fill="${c.l}" opacity=".9" stroke="${c.d}" stroke-width="4"/>
    <rect x="88" y="128" width="26" height="48" rx="3" fill="${c.d}"/>
    <rect x="58" y="112" width="22" height="22" fill="#ffd86b" stroke="${c.d}" stroke-width="3"/>
    <rect x="124" y="112" width="22" height="22" fill="#ffd86b" stroke="${c.d}" stroke-width="3"/>
    <rect x="132" y="50" width="14" height="30" fill="${c.d}"/>
    <path d="M176 60 L176 186 M164 60 L164 80 Q176 92 188 80 L188 60 M176 60 L176 80" stroke="${c.l}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  'tien-tri': (c) => `
    <circle cx="100" cy="88" r="62" fill="${c.a}" opacity=".18"/>
    <circle cx="100" cy="88" r="52" fill="url(#orb)" stroke="${c.l}" stroke-width="4"/>
    <path d="M80 70 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z M118 92 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#fff"/>
    <ellipse cx="82" cy="62" rx="14" ry="8" fill="#fff" opacity=".35" transform="rotate(-30 82 62)"/>
    <path d="M60 140 L140 140 L154 174 L46 174 Z" fill="#c9a24a" stroke="#6e5418" stroke-width="4" stroke-linejoin="round"/>`,
  'bao-ve': (c) => `
    <path d="M100 18 L166 42 Q166 132 100 184 Q34 132 34 42 Z" fill="${c.d}" stroke="${c.a}" stroke-width="6" stroke-linejoin="round"/>
    <path d="M100 36 L150 54 Q150 124 100 164 Q50 124 50 54 Z" fill="${c.a}" opacity=".35"/>
    <path d="M100 52 L100 150 M62 86 L138 86" stroke="${c.l}" stroke-width="12" stroke-linecap="round"/>`,
  'phu-thuy': (c) => `
    <path d="M44 92 L44 70 L72 70 L72 92 Q100 108 96 140 Q92 182 58 182 Q24 182 20 140 Q16 108 44 92 Z" fill="#59d17a" stroke="${c.l}" stroke-width="4"/>
    <rect x="40" y="58" width="36" height="14" rx="4" fill="#a06b3a"/>
    <path d="M28 136 Q58 124 88 136 L88 150 Q58 176 28 150 Z" fill="#2fa354" opacity=".8"/>
    <path d="M128 70 L128 40 L156 40 L156 70 L172 92 L172 176 Q172 184 164 184 L120 184 Q112 184 112 176 L112 92 Z" fill="#8a4fd8" stroke="${c.l}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="124" y="28" width="36" height="14" rx="4" fill="#a06b3a"/>
    <circle cx="142" cy="128" r="14" fill="${c.l}"/><rect x="134" y="138" width="16" height="10" rx="2" fill="${c.l}"/>
    <circle cx="137" cy="127" r="3.5" fill="#8a4fd8"/><circle cx="147" cy="127" r="3.5" fill="#8a4fd8"/>`,
  'tho-san': (c) => `
    <circle cx="100" cy="100" r="74" fill="none" stroke="${c.a}" stroke-width="6"/>
    <circle cx="100" cy="100" r="48" fill="none" stroke="${c.a}" stroke-width="5" opacity=".7"/>
    <circle cx="100" cy="100" r="18" fill="${c.a}"/>
    <path d="M100 14 L100 46 M100 154 L100 186 M14 100 L46 100 M154 100 L186 100" stroke="${c.l}" stroke-width="5" stroke-linecap="round"/>
    <path d="M168 32 L104 96" stroke="${c.l}" stroke-width="6" stroke-linecap="round"/>
    <path d="M104 96 L120 92 L108 80 Z" fill="${c.l}"/>
    <path d="M168 32 L184 26 L176 42 Z M160 26 L176 18 M174 40 L182 24" stroke="#c9a24a" stroke-width="5" stroke-linecap="round" fill="#c9a24a"/>`,
  'than-tinh-yeu': (c) => `
    <path d="M38 92 Q8 70 22 48 Q40 30 62 52 Q44 66 38 92 Z" fill="${c.l}" opacity=".8"/>
    <path d="M162 92 Q192 70 178 48 Q160 30 138 52 Q156 66 162 92 Z" fill="${c.l}" opacity=".8"/>
    <path d="M100 176 Q30 124 40 76 Q50 40 82 46 Q96 50 100 66 Q104 50 118 46 Q150 40 160 76 Q170 124 100 176 Z" fill="#ff6fa8" stroke="${c.l}" stroke-width="4"/>
    <path d="M24 160 L176 40" stroke="#f5c542" stroke-width="6" stroke-linecap="round"/>
    <path d="M176 40 L156 42 L172 56 Z" fill="#f5c542"/><path d="M24 160 L18 146 M24 160 L38 164 M32 154 L26 140 M32 154 L46 158" stroke="#f5c542" stroke-width="4" stroke-linecap="round"/>`,
  'thi-truong': (c) => `
    <rect x="62" y="22" width="76" height="86" rx="6" fill="#1b1b22" stroke="${c.l}" stroke-width="4"/>
    <rect x="62" y="86" width="76" height="14" fill="#c43c3c"/>
    <ellipse cx="100" cy="110" rx="66" ry="14" fill="#1b1b22" stroke="${c.l}" stroke-width="4"/>
    <path d="M100 126 L84 176 L100 166 L116 176 Z" fill="#3a7bd5"/>
    <circle cx="100" cy="160" r="22" fill="#f5c542" stroke="#8a6512" stroke-width="4"/>
    <path d="M100 148 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1z" fill="#8a6512"/>`,
  'gia-lang': (c) => `
    <circle cx="100" cy="66" r="40" fill="#f0c9a0" stroke="${c.d}" stroke-width="4"/>
    <path d="M60 66 Q56 30 100 26 Q144 30 140 66 Q132 46 100 44 Q68 46 60 66 Z" fill="#e8e8e8"/>
    <path d="M62 76 Q60 150 100 178 Q140 150 138 76 Q122 98 100 96 Q78 98 62 76 Z" fill="#f4f4f4" stroke="#bdbdbd" stroke-width="3"/>
    <path d="M78 62 Q86 56 94 62 M106 62 Q114 56 122 62" stroke="#555" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M84 104 Q100 112 116 104" stroke="#999" stroke-width="3" fill="none"/>
    <path d="M168 40 Q184 40 182 56 L170 190" stroke="#a06b3a" stroke-width="9" fill="none" stroke-linecap="round"/>`,
  'hoang-tu': (c) => `
    <ellipse cx="100" cy="160" rx="72" ry="18" fill="#7a2240" stroke="${c.l}" stroke-width="3"/>
    <path d="M44 140 L36 64 L70 96 L100 44 L130 96 L164 64 L156 140 Z" fill="#f5c542" stroke="#8a6512" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="36" cy="60" r="8" fill="#f5c542"/><circle cx="100" cy="38" r="9" fill="#f5c542"/><circle cx="164" cy="60" r="8" fill="#f5c542"/>
    <circle cx="100" cy="112" r="11" fill="#e0524a"/><circle cx="68" cy="120" r="8" fill="#3a7bd5"/><circle cx="132" cy="120" r="8" fill="#59d17a"/>`,
  'tien-tri-tap-su': (c) => `
    <path d="M100 60 L100 172 Q70 156 24 162 L24 54 Q70 46 100 60 Z" fill="${c.l}" stroke="${c.d}" stroke-width="4"/>
    <path d="M100 60 L100 172 Q130 156 176 162 L176 54 Q130 46 100 60 Z" fill="#f6f0dc" stroke="${c.d}" stroke-width="4"/>
    <path d="M40 80 L84 84 M40 100 L84 104 M40 120 L84 124 M116 84 L160 80 M116 104 L160 100" stroke="#9aa" stroke-width="3"/>
    <circle cx="138" cy="128" r="18" fill="url(#orb)" stroke="${c.d}" stroke-width="3"/>
    <path d="M100 4 l8 18 18 8 -18 8 -8 18 -8 -18 -18 -8 18 -8z" fill="#ffe46b"/>`,
  'hoi-kin': (c) => `
    <path d="M100 20 L176 156 L24 156 Z" fill="none" stroke="${c.a}" stroke-width="6" stroke-linejoin="round"/>
    <circle cx="100" cy="74" r="26" fill="none" stroke="#f5c542" stroke-width="9"/>
    <rect x="94" y="98" width="12" height="78" rx="4" fill="#f5c542"/>
    <path d="M106 140 L124 140 M106 158 L120 158" stroke="#f5c542" stroke-width="9" stroke-linecap="round"/>`,
  'lao-mat-ngu': (c) => `
    <path d="M14 104 Q100 20 186 104 Q100 188 14 104 Z" fill="${c.l}" stroke="${c.d}" stroke-width="5"/>
    <circle cx="100" cy="104" r="38" fill="#3a7bd5"/><circle cx="100" cy="104" r="20" fill="#0b0b10"/>
    <circle cx="90" cy="94" r="7" fill="#fff"/>
    <path d="M30 140 Q100 176 170 140" stroke="#5b3a7a" stroke-width="6" fill="none" opacity=".7"/>
    <path d="M150 16 Q130 30 144 52 Q120 46 126 22 Q134 10 150 16 Z" fill="#ffe46b"/>
    <path d="M40 30 L60 30 L40 50 L60 50" stroke="${c.a}" stroke-width="4" fill="none"/><path d="M34 54 L66 24" stroke="#e0524a" stroke-width="5"/>`,
  'ke-ngoc': (c) => `
    <path d="M50 150 Q40 80 16 52 Q70 60 100 120 Q130 60 184 52 Q160 80 150 150 Z" fill="#7a3fb0" stroke="${c.l}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M100 120 Q92 60 100 20 Q108 60 100 120" fill="#e0524a" stroke="${c.l}" stroke-width="3"/>
    <path d="M100 120 Q76 80 16 52 L50 150 Z" fill="#f5c542" opacity=".85"/>
    <rect x="46" y="146" width="108" height="22" rx="8" fill="${c.l}"/>
    <circle cx="16" cy="52" r="10" fill="#f5c542"/><circle cx="184" cy="52" r="10" fill="#f5c542"/><circle cx="100" cy="18" r="10" fill="#f5c542"/>`,
  'ke-pha-hoai': (c) => `
    <rect x="40" y="96" width="120" height="84" rx="8" fill="${c.d}" stroke="${c.a}" stroke-width="5"/>
    <rect x="70" y="92" width="60" height="10" rx="4" fill="#111"/>
    <rect x="80" y="54" width="40" height="50" fill="${c.l}" stroke="${c.d}" stroke-width="3" transform="rotate(-8 100 80)"/>
    <path d="M90 74 L98 82 L112 64" stroke="#2fa354" stroke-width="5" fill="none" transform="rotate(-8 100 80)"/>
    <path d="M30 40 Q100 -6 170 40" stroke="${c.a}" stroke-width="6" fill="none"/><path d="M170 40 L148 40 L164 22 Z" fill="${c.a}"/>
    <path d="M170 64 Q100 110 30 64" stroke="${c.l}" stroke-width="6" fill="none" opacity=".0"/>`,
  'phap-su': (c) => `
    <circle cx="70" cy="140" r="40" fill="url(#orbDark)" stroke="${c.a}" stroke-width="4"/>
    <path d="M58 128 Q70 116 82 128 Q70 140 58 128 Z" fill="#ff6b6b"/><circle cx="70" cy="128" r="4" fill="#000"/>
    <path d="M100 184 L164 40" stroke="#5a3a20" stroke-width="10" stroke-linecap="round"/>
    <path d="M164 14 l8 18 20 2 -15 13 5 20 -18 -11 -18 11 5 -20 -15 -13 20 -2z" fill="${c.a}" stroke="${c.l}" stroke-width="3"/>
    <path d="M120 60 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z M186 92 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="${c.l}"/>`,
  'tay-sai': (c) => `
    <path d="M14 84 Q40 54 82 66 Q100 76 118 66 Q160 54 186 84 Q178 134 128 136 Q108 136 100 116 Q92 136 72 136 Q22 134 14 84 Z" fill="${c.d}" stroke="${c.a}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M44 92 Q62 78 82 94 Q62 106 44 92 Z M118 94 Q138 78 156 92 Q138 106 118 94 Z" fill="#0b0b10" stroke="${c.a}" stroke-width="3"/>
    <path d="M186 84 Q196 60 176 40 M14 84 Q4 60 24 40" stroke="${c.a}" stroke-width="4" fill="none"/>
    <path d="M100 136 L100 186" stroke="#5a3a20" stroke-width="6"/>`,
  'bi-nguyen': (c) => `
    <circle cx="100" cy="96" r="72" fill="${c.l}" opacity=".9"/>
    <circle cx="130" cy="76" r="62" fill="${c.bg2}"/>
    <path d="M40 40 Q70 100 56 168 M70 30 Q102 96 90 176 M102 26 Q132 92 124 170" stroke="#ef5b4f" stroke-width="9" fill="none" stroke-linecap="round"/>
    <path d="M40 40 Q70 100 56 168 M70 30 Q102 96 90 176 M102 26 Q132 92 124 170" stroke="#ffb4ae" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  'nguoi-lai': (c) => `
    <path d="M100 20 Q40 22 40 96 Q40 160 100 180 Z" fill="#f0c9a0" stroke="${c.d}" stroke-width="4"/>
    <path d="M100 20 L132 6 L138 48 Q164 70 160 110 Q156 158 100 180 Z" fill="#5b4a46" stroke="${c.d}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M100 20 L100 180" stroke="${c.d}" stroke-width="4"/>
    <ellipse cx="74" cy="90" rx="9" ry="6" fill="#333"/><path d="M118 86 L140 92 L120 98 Z" fill="#ffe46b"/>
    <path d="M70 140 Q86 148 100 142" stroke="#a0524a" stroke-width="4" fill="none"/>
    <path d="M100 142 L112 140 L108 156 Z" fill="#fff"/>`,
  'chan-doi': (c) => `
    <path d="M100 0 L100 70" stroke="#c9a46a" stroke-width="10"/>
    <rect x="88" y="60" width="24" height="44" rx="8" fill="#b08a50" stroke="#6e5418" stroke-width="3"/>
    <path d="M90 70 L110 70 M90 80 L110 80 M90 90 L110 90" stroke="#6e5418" stroke-width="3"/>
    <ellipse cx="100" cy="146" rx="46" ry="42" fill="none" stroke="#c9a46a" stroke-width="12"/>
    <ellipse cx="100" cy="146" rx="46" ry="42" fill="none" stroke="#6e5418" stroke-width="2" stroke-dasharray="6 8"/>`,
  'ma-ca-rong': (c) => `
    <path d="M100 70 Q86 40 70 62 Q52 46 30 64 Q20 52 2 58 Q18 90 18 120 Q40 104 56 118 Q70 102 86 118 Q92 104 100 112 Q108 104 114 118 Q130 102 144 118 Q160 104 182 120 Q182 90 198 58 Q180 52 170 64 Q148 46 130 62 Q114 40 100 70 Z" fill="${c.d}" stroke="${c.a}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M90 74 L96 84 L100 76 L104 84 L110 74" fill="none" stroke="${c.a}" stroke-width="3"/>
    <circle cx="92" cy="86" r="4" fill="#ff4a4a"/><circle cx="108" cy="86" r="4" fill="#ff4a4a"/>
    <path d="M76 140 Q100 164 124 140 Z" fill="#2a0a12" stroke="${c.l}" stroke-width="3"/>
    <path d="M84 142 L90 160 L96 143 M104 143 L110 160 L116 142" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
    <path d="M110 160 Q112 176 108 184" stroke="#d0102a" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  'giao-chu': (c) => `
    <path d="M100 14 Q40 24 34 110 Q30 160 22 186 L178 186 Q170 160 166 110 Q160 24 100 14 Z" fill="${c.d}" stroke="${c.a}" stroke-width="5"/>
    <path d="M100 38 Q66 46 64 100 Q66 132 100 136 Q134 132 136 100 Q134 46 100 38 Z" fill="#050302"/>
    <path d="M80 92 L94 96 M106 96 L120 92" stroke="${c.a}" stroke-width="5" stroke-linecap="round"/>
    <rect x="88" y="140" width="24" height="46" rx="3" fill="#f6ead0"/>
    <path d="M100 112 Q90 126 100 138 Q110 126 100 112 Z" fill="#ffb84d"/><circle cx="100" cy="128" r="16" fill="#ffb84d" opacity=".3"/>`,
  'sao-chep': (c) => `
    <ellipse cx="100" cy="82" rx="58" ry="70" fill="#9fd3ff" stroke="#c9a24a" stroke-width="9"/>
    <path d="M100 152 L100 192" stroke="#c9a24a" stroke-width="14" stroke-linecap="round"/>
    <path d="M72 40 Q60 70 74 110" stroke="#fff" stroke-width="6" opacity=".6" fill="none" stroke-linecap="round"/>
    <circle cx="100" cy="70" r="18" fill="${c.d}" opacity=".8"/><path d="M70 130 Q100 92 130 130 Z" fill="${c.d}" opacity=".8"/>
    <text x="150" y="40" font-family="${FONT}" font-size="40" font-weight="800" fill="${c.l}">?</text>`,
  'muc-su': (c) => `
    <path d="M100 4 L100 44 M80 20 L120 20" stroke="#f5c542" stroke-width="8" stroke-linecap="round"/>
    <path d="M100 20 L100 20" stroke="#fff"/>
    <g opacity=".5" stroke="#f5c542" stroke-width="3"><path d="M100 20 L50 0 M100 20 L150 0 M100 20 L40 40 M100 20 L160 40"/></g>
    <path d="M30 70 L100 84 L170 70 L170 176 L100 190 L30 176 Z" fill="#5a2a1a" stroke="${c.l}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M100 84 L100 190" stroke="${c.l}" stroke-width="3"/>
    <path d="M65 110 L65 160 M48 126 L82 126" stroke="#f5c542" stroke-width="7" stroke-linecap="round"/>`,
  'hon-ma': (c) => `
    <path d="M40 186 L40 92 Q40 22 100 22 Q160 22 160 92 L160 186 L140 168 L120 186 L100 168 L80 186 L60 168 Z" fill="${c.l}" opacity=".92" stroke="#fff" stroke-width="3"/>
    <ellipse cx="78" cy="86" rx="12" ry="18" fill="#1b2230"/><ellipse cx="122" cy="86" rx="12" ry="18" fill="#1b2230"/>
    <ellipse cx="100" cy="130" rx="14" ry="18" fill="#1b2230"/>
    <path d="M168 40 L190 40 M170 60 L186 60" stroke="${c.l}" stroke-width="3" opacity=".5"/>`,
};

function card(r) {
  const c = { ...PAL[r.team] };
  const team = TEAMS[r.team];
  const icon = ICONS[r.id] ? ICONS[r.id](c) : `<text x="100" y="120" text-anchor="middle" font-size="80">?</text>`;
  const nameSize = r.name.length > 13 ? 22 : r.name.length > 10 ? 25 : 28;
  const lines = wrap(r.card || r.desc, 27).slice(0, 3);
  const textY = 404 - (lines.length - 1) * 10;
  // Sao trang trí (cố định theo id để mỗi lá khác nhau một chút)
  let seed = [...r.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9973, 7);
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const stars = Array.from({ length: 22 }, () => `<circle cx="${(24 + rnd() * 252).toFixed(1)}" cy="${(70 + rnd() * 250).toFixed(1)}" r="${(0.6 + rnd() * 1.6).toFixed(1)}" fill="#fff" opacity="${(0.2 + rnd() * 0.5).toFixed(2)}"/>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.bg1}"/><stop offset="1" stop-color="${c.bg2}"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${c.a}" stop-opacity=".45"/><stop offset="1" stop-color="${c.a}" stop-opacity="0"/></radialGradient>
    <radialGradient id="orb" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#e9f3ff"/><stop offset=".45" stop-color="#7ab8ff"/><stop offset="1" stop-color="#3b2a8a"/></radialGradient>
    <radialGradient id="orbDark" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#d9b8ff"/><stop offset=".5" stop-color="#5a2a9a"/><stop offset="1" stop-color="#12061f"/></radialGradient>
    <linearGradient id="ribbon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.a}"/><stop offset="1" stop-color="${c.d}"/></linearGradient>
  </defs>
  <rect x="0" y="0" width="${W}" height="${H}" rx="22" fill="${c.bg2}"/>
  <rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="16" fill="url(#bg)" stroke="${c.a}" stroke-width="3"/>
  <rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="11" fill="none" stroke="${c.a}" stroke-opacity=".35" stroke-width="1.5"/>
  ${[[16, 16, 1, 1], [W - 16, 16, -1, 1], [16, H - 16, 1, -1], [W - 16, H - 16, -1, -1]].map(([x, y, sx, sy]) =>
    `<path d="M${x} ${y + sy * 30} Q${x} ${y} ${x + sx * 30} ${y}" fill="none" stroke="${c.a}" stroke-width="3"/><circle cx="${x + sx * 9}" cy="${y + sy * 9}" r="3" fill="${c.a}"/>`).join('')}
  ${stars}
  <path d="M30 34 L270 34 L258 52 L270 70 L30 70 L42 52 Z" fill="url(#ribbon)" stroke="${c.l}" stroke-opacity=".6" stroke-width="1.5"/>
  <text x="150" y="${52 + nameSize * 0.36}" text-anchor="middle" font-family="${FONT}" font-weight="800" font-size="${nameSize}" fill="#fff" letter-spacing=".5">${esc(r.name.toUpperCase())}</text>
  <circle cx="150" cy="214" r="128" fill="url(#glow)"/>
  <g transform="translate(32 96) scale(1.18)">${icon}</g>
  <rect x="${150 - (team.name.length * 4.6 + 18)}" y="338" width="${team.name.length * 9.2 + 36}" height="26" rx="13" fill="${c.d}" stroke="${c.a}" stroke-width="1.5"/>
  <text x="150" y="356" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="13" fill="${c.a}">${esc(team.name)}</text>
  ${lines.map((l, i) => `<text x="150" y="${textY + i * 22}" text-anchor="middle" font-family="${FONT}" font-size="16" fill="${c.l}">${esc(l)}</text>`).join('\n  ')}
</svg>
`;
}

fs.mkdirSync(OUT, { recursive: true });
for (const r of ROLES) fs.writeFileSync(path.join(OUT, `${r.id}.svg`), card(r));
console.log(`Đã vẽ ${ROLES.length} lá bài vào ${OUT}`);
