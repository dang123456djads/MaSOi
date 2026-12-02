// Danh sách vai - dùng chung cho server và trình duyệt.
// Muốn đổi phe / mô tả / thứ tự gọi đêm thì sửa ở đây.
(function (root) {
  const TEAMS = {
    wolf: { name: 'Phe Ma Sói', color: '#e0524a' },
    village: { name: 'Phe Dân Làng', color: '#6cc07a' },
    love: { name: 'Phe Cặp Đôi', color: '#ff7eb6' },
  };

  // pack: các vai thấy nhau (bầy sói)
  // night: thứ tự gọi dậy ban đêm (null = không gọi)
  // max: số lượng tối đa, step: bước tăng giảm
  const ROLES = [
    {
      id: 'ma-soi', name: 'Ma Sói', team: 'wolf', pack: true,
      desc: 'Mỗi đêm cùng đồng bọn chọn 1 người để loại bỏ.',
      night: 30, call: 'Ma Sói thức dậy, cùng chọn 1 người để giết.',
    },
    {
      id: 'soi-truong-lao', name: 'Ma Sói Trưởng Lão', team: 'wolf', pack: true, max: 1,
      desc: 'Dẫn dắt bầy sói, có quyền quyết định cuối cùng khi bầy sói chọn người trong đêm.',
      night: 30, call: 'Ma Sói Trưởng Lão chốt người bị giết.',
    },
    {
      id: 'tien-tri', name: 'Tiên Tri', team: 'village', max: 1,
      desc: 'Mỗi đêm được xem 1 người chơi là Dân Làng hay Ma Sói.',
      night: 50, call: 'Tiên Tri thức dậy, chỉ 1 người để xem phe.',
    },
    {
      id: 'phu-thuy', name: 'Phù Thủy', team: 'village', max: 1,
      desc: 'Có 2 lọ thuốc dùng 1 lần: thuốc hồi sinh cứu người bị giết, thuốc độc loại bỏ 1 người.',
      night: 40, call: 'Phù Thủy thức dậy, xem ai bị giết, dùng thuốc cứu hoặc thuốc độc.',
    },
    {
      id: 'bao-ve', name: 'Bảo Vệ', team: 'village', max: 1,
      desc: 'Mỗi đêm chọn 1 người để bảo vệ khỏi bị giết.',
      night: 20, call: 'Bảo Vệ thức dậy, chọn 1 người để bảo vệ.',
    },
    {
      id: 'tho-san', name: 'Thợ Săn', team: 'village', max: 1,
      desc: 'Khi bị loại, được chọn 1 người khác chết theo.',
      night: null,
    },
    {
      id: 'dan-lang', name: 'Dân Làng', team: 'village',
      desc: 'Tìm ra Ma Sói và bảo vệ ngôi làng.',
      night: null,
    },
    {
      id: 'than-tinh-yeu', name: 'Thần Tình Yêu', team: 'village', max: 1,
      desc: 'Đêm đầu tiên chọn 2 người ghép thành Cặp Đôi (được chọn cả bản thân). Cặp Đôi giữ vai cũ, biết mặt nhau và chết theo nhau. Nếu ghép 1 Sói với 1 người phe Dân, hai người thành phe riêng: chỉ thắng khi là 2 người sống sót cuối cùng.',
      night: null,
    },
    {
      id: 'ke-ngoc', name: 'Kẻ Ngốc', team: 'village', max: 1,
      desc: 'Bạn không biết mình là ai. Hãy dựa vào phán đoán của mọi người.',
      night: null,
    },
    {
      id: 'ke-pha-hoai', name: 'Kẻ Phá Hoại', team: 'wolf', max: 1,
      desc: 'Có thể đổi kết quả bỏ phiếu của 1 người chơi. Không biết bầy sói là ai.',
      night: null,
    },
  ];

  const byId = {};
  ROLES.forEach((r) => { byId[r.id] = r; });

  function emptyCounts() {
    const c = {};
    ROLES.forEach((r) => { c[r.id] = 0; });
    return c;
  }

  // Gợi ý bộ vai theo số người chơi
  function suggest(n) {
    const c = emptyCounts();
    if (n <= 0) return c;
    let wolves = n <= 5 ? 1 : n <= 8 ? 2 : n <= 12 ? 3 : n <= 16 ? 4 : 5;
    if (n >= 10) { c['soi-truong-lao'] = 1; wolves -= 1; }
    c['ma-soi'] = wolves;
    const add = (id, min) => { if (n >= min) c[id] = 1; };
    add('tien-tri', 3);
    add('bao-ve', 5);
    add('phu-thuy', 6);
    add('tho-san', 8);
    add('than-tinh-yeu', 9);
    add('ke-ngoc', 12);
    add('ke-pha-hoai', 14);
    let used = 0;
    for (const k in c) used += c[k];
    c['dan-lang'] = Math.max(0, n - used);
    return c;
  }

  const api = { TEAMS, ROLES, byId, emptyCounts, suggest };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MaSoi = api;
})(typeof self !== 'undefined' ? self : this);
