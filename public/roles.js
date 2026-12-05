// Danh sách vai - dùng chung cho server và trình duyệt.
// desc: mô tả đầy đủ (hiện trên điện thoại) · card: câu ngắn in trên lá bài
(function (root) {
  const TEAMS = {
    village: { name: 'Phe Dân Làng', color: '#6cc07a' },
    wolf: { name: 'Phe Ma Sói', color: '#e0524a' },
    vampire: { name: 'Phe Ma Cà Rồng', color: '#b06cff' },
    cult: { name: 'Phe Giáo Phái', color: '#f0a840' },
    tanner: { name: 'Phe Một Mình', color: '#9aa3ad' },
    love: { name: 'Phe Cặp Đôi', color: '#ff7eb6' },
  };

  // pack: thuộc bầy sói (thấy nhau, cùng cắn ban đêm)
  // max: số lượng tối đa trong một ván
  // group: nhóm hiển thị ở bàn quản trò
  const ROLES = [
    // ---------- Cơ bản ----------
    { id: 'ma-soi', name: 'Ma Sói', team: 'wolf', pack: true, group: 'basic',
      desc: 'Mỗi đêm cùng cả bầy thống nhất chọn 1 người để cắn.',
      card: 'Mỗi đêm cùng bầy chọn 1 người để cắn.' },
    { id: 'dan-lang', name: 'Dân Làng', team: 'village', group: 'basic',
      desc: 'Không có chức năng đặc biệt. Tìm ra Ma Sói và vote treo cổ chúng.',
      card: 'Tìm ra sói và vote treo cổ chúng.' },
    { id: 'tien-tri', name: 'Tiên Tri', team: 'village', max: 1, group: 'basic',
      desc: 'Mỗi đêm soi 1 người để biết người đó có phải Ma Sói không.',
      card: 'Mỗi đêm soi 1 người xem có phải sói.' },
    { id: 'bao-ve', name: 'Bảo Vệ', team: 'village', max: 1, group: 'basic',
      desc: 'Mỗi đêm chọn 1 người để che chắn khỏi bị cắn. Không được bảo vệ cùng 1 người 2 đêm liền.',
      card: 'Mỗi đêm che chắn 1 người khỏi bị cắn.' },
    { id: 'phu-thuy', name: 'Phù Thủy', team: 'village', max: 1, group: 'basic',
      desc: 'Có 1 lọ thuốc hồi sinh (cứu người bị sói cắn) và 1 lọ thuốc độc (giết 1 người). Mỗi lọ dùng 1 lần, mỗi đêm tối đa 1 lọ.',
      card: '1 lọ cứu, 1 lọ độc. Mỗi lọ dùng 1 lần.' },
    { id: 'tho-san', name: 'Thợ Săn', team: 'village', max: 1, group: 'basic',
      desc: 'Khi chết được bắn 1 người chết theo.',
      card: 'Khi chết được bắn 1 người chết theo.' },

    // ---------- Dân làng mở rộng ----------
    { id: 'than-tinh-yeu', name: 'Thần Tình Yêu', team: 'village', max: 1, group: 'village',
      desc: 'Đêm đầu tiên chọn 2 người ghép thành Cặp Đôi (được chọn cả bản thân). Cặp Đôi giữ vai cũ, biết mặt nhau và chết theo nhau. Nếu ghép 1 Sói với 1 người phe khác, hai người thành phe riêng: chỉ thắng khi là 2 người sống sót cuối cùng.',
      card: 'Đêm đầu ghép 2 người thành Cặp Đôi.' },
    { id: 'thi-truong', name: 'Thị Trưởng', team: 'village', max: 1, group: 'village',
      desc: 'Phiếu vote của bạn được tính gấp đôi.',
      card: 'Phiếu vote của bạn tính gấp đôi.' },
    { id: 'gia-lang', name: 'Già Làng', team: 'village', max: 1, group: 'village',
      desc: 'Da dày thịt chắc: lần đầu bị sói cắn bạn vẫn sống. Lần thứ hai thì hết cứu.',
      card: 'Chịu được 1 lần bị sói cắn.' },
    { id: 'hoang-tu', name: 'Hoàng Tử', team: 'village', max: 1, group: 'village',
      desc: 'Lần đầu bị cả làng vote treo cổ, bạn lộ thân phận Hoàng Tử và được tha.',
      card: 'Bị vote treo cổ lần đầu thì được tha.' },
    { id: 'tien-tri-tap-su', name: 'Tiên Tri Tập Sự', team: 'village', max: 1, group: 'village',
      desc: 'Khi Tiên Tri chết, bạn được nối nghiệp và trở thành Tiên Tri mới.',
      card: 'Tiên Tri chết thì bạn lên thay.' },
    { id: 'hoi-kin', name: 'Hội Kín', team: 'village', max: 3, group: 'village',
      desc: 'Các thành viên Hội Kín biết mặt nhau ngay từ đầu. Cả hội đều là người tốt.',
      card: 'Các thành viên Hội Kín biết mặt nhau.' },
    { id: 'lao-mat-ngu', name: 'Lão Mất Ngủ', team: 'village', max: 1, group: 'village',
      desc: 'Mỗi sáng bạn biết đêm qua có ai "ghé thăm" mình không (bị cắn, được bảo vệ, bị soi, bị đầu độc…). Không biết là ai.',
      card: 'Mỗi sáng biết đêm qua có ai ghé mình.' },
    { id: 'ke-ngoc', name: 'Kẻ Ngốc', team: 'village', max: 1, group: 'village',
      desc: 'Phe làng. Lần đầu bị cả làng vote treo cổ, bạn lật bài và được tha, nhưng từ đó mất quyền vote. Bị sói cắn, bị bắn hay bị đầu độc thì vẫn chết như thường.',
      card: 'Bị treo thì được tha, nhưng mất quyền vote.' },

    // ---------- Phe Sói mở rộng ----------
    { id: 'soi-truong-lao', name: 'Sói Trưởng Lão', team: 'wolf', pack: true, max: 1, group: 'wolf',
      desc: 'Đầu đàn: cả bầy chọn xong mà khác nhau thì lựa chọn của bạn là quyết định cuối cùng.',
      card: 'Bầy chọn khác nhau thì bạn quyết.' },
    { id: 'soi-con', name: 'Sói Con', team: 'wolf', pack: true, max: 1, group: 'wolf',
      desc: 'Bạn là sói. Nếu bạn chết, đêm sau cả bầy nổi điên và được cắn 2 người.',
      card: 'Bạn chết thì đêm sau bầy cắn 2 người.' },
    { id: 'phap-su', name: 'Pháp Sư Hắc Ám', team: 'wolf', max: 1, group: 'wolf',
      desc: 'Phe Sói nhưng không cắn và không biết bầy sói. Mỗi đêm soi 1 người xem có phải Tiên Tri không.',
      card: 'Mỗi đêm soi tìm Tiên Tri cho phe Sói.' },
    { id: 'tay-sai', name: 'Tay Sai', team: 'wolf', max: 1, group: 'wolf',
      desc: 'Bạn biết ai là sói nhưng sói không biết bạn. Hãy giúp bầy sói thắng.',
      card: 'Biết mặt bầy sói, âm thầm giúp chúng.' },
    { id: 'ke-pha-hoai', name: 'Kẻ Phá Hoại', team: 'wolf', max: 1, group: 'wolf',
      desc: 'Một lần mỗi ván: tráo phiếu của 1 người thành giống phiếu của bạn. Không biết bầy sói là ai.',
      card: 'Một lần mỗi ván: tráo phiếu 1 người.' },
    { id: 'bi-nguyen', name: 'Người Bị Nguyền', team: 'village', max: 1, group: 'wolf',
      desc: 'Bạn là dân, nhưng nếu bị sói cắn thì không chết mà hóa thành Ma Sói và về phe Sói.',
      card: 'Bị sói cắn thì hóa thành sói.' },
    { id: 'nguoi-lai', name: 'Người Lai Sói', team: 'village', max: 1, group: 'wolf',
      desc: 'Bạn là người tốt, nhưng Tiên Tri soi bạn sẽ ra kết quả là Sói.',
      card: 'Người tốt, nhưng Tiên Tri soi ra Sói.' },

    // ---------- Phe thứ ba ----------
    { id: 'chan-doi', name: 'Kẻ Chán Đời', team: 'tanner', max: 1, group: 'third',
      desc: 'Bạn thắng một mình nếu bị cả làng vote treo cổ. Bị sói cắn chết thì thua.',
      card: 'Thắng một mình nếu bị vote treo cổ.' },
    { id: 'ma-ca-rong', name: 'Ma Cà Rồng', team: 'vampire', max: 1, group: 'third',
      desc: 'Phe riêng. Mỗi đêm hút máu 1 người. Sói cắn bạn không chết. Thắng khi chỉ còn bạn và tối đa 1 người khác.',
      card: 'Mỗi đêm hút máu 1 người. Sói không cắn chết được.' },
    { id: 'giao-chu', name: 'Giáo Chủ', team: 'cult', max: 1, group: 'third',
      desc: 'Phe riêng. Mỗi đêm kết nạp 1 người vào giáo phái (họ không biết). Thắng khi mọi người còn sống đều thuộc giáo phái.',
      card: 'Mỗi đêm kết nạp 1 người. Cả làng vào đạo thì thắng.' },

    // ---------- Vai gây rối ----------
    { id: 'sao-chep', name: 'Kẻ Sao Chép', team: 'village', max: 1, group: 'chaos',
      desc: 'Đêm đầu tiên chọn 1 người. Khi người đó chết, bạn nhận luôn vai và phe của họ.',
      card: 'Người bạn chọn chết thì bạn nhận vai họ.' },
    { id: 'muc-su', name: 'Mục Sư', team: 'village', max: 1, group: 'chaos',
      desc: 'Một lần mỗi ván, ban đêm ban phước cho 1 người: người đó thoát chết 1 lần trong đêm.',
      card: 'Ban phước 1 lần: người đó thoát chết 1 đêm.' },
    { id: 'hon-ma', name: 'Hồn Ma', team: 'village', max: 1, group: 'chaos',
      desc: 'Khi đã chết, mỗi đêm bạn được gửi 1 chữ cái cho cả làng đọc vào sáng hôm sau.',
      card: 'Chết rồi mỗi đêm gửi 1 chữ cái cho làng.' },
  ];

  const GROUPS = [
    { id: 'basic', name: 'Cơ bản' },
    { id: 'village', name: 'Dân làng mở rộng' },
    { id: 'wolf', name: 'Phe Sói mở rộng' },
    { id: 'third', name: 'Phe thứ ba' },
    { id: 'chaos', name: 'Vai gây rối' },
  ];

  const byId = {};
  ROLES.forEach((r) => { byId[r.id] = r; });

  // ---------- Cân bằng ----------
  // Điểm sức mạnh mỗi vai: dương = giúp phe Làng, âm = giúp phe Sói/phe thứ ba.
  // Tổng điểm bộ vai gần 0 là cân. Dân Làng +1 nên làng càng đông càng cần thêm sói.
  const POWER = {
    'ma-soi': -6, 'dan-lang': 1, 'tien-tri': 7, 'bao-ve': 3, 'phu-thuy': 4, 'tho-san': 3,
    'than-tinh-yeu': -3, 'thi-truong': 2, 'gia-lang': 3, 'hoang-tu': 3, 'tien-tri-tap-su': 4,
    'hoi-kin': 2, 'lao-mat-ngu': 2, 'ke-ngoc': 2,
    'soi-truong-lao': -7, 'soi-con': -8, 'phap-su': -5, 'tay-sai': -5, 'ke-pha-hoai': -3,
    'bi-nguyen': -3, 'nguoi-lai': -2,
    'chan-doi': -2, 'ma-ca-rong': -7, 'giao-chu': -5,
    'sao-chep': -2, 'muc-su': 3, 'hon-ma': 2,
  };
  ROLES.forEach((r) => { r.power = POWER[r.id] || 0; });

  // Số sói biết cắn tối thiểu cho từng số người, và giới hạn phe Sói
  const minPack = (total) => Math.max(1, Math.floor(total / 6));
  const tooManyWolves = (wolfSide, total) => wolfSide * 3 > total + (total >= 8 ? 1 : 0);

  // Chấm điểm bộ vai, trả về điểm, mức lệch và các cảnh báo
  function balance(counts) {
    let score = 0, total = 0, pack = 0, wolfSide = 0, third = 0;
    const has = (id) => (counts[id] || 0) > 0;
    for (const r of ROLES) {
      const c = counts[r.id] || 0;
      if (!c) continue;
      total += c;
      score += r.power * c;
      if (r.pack) pack += c;
      if (r.team === 'wolf') wolfSide += c;
      if (!['village', 'wolf'].includes(r.team)) third += c;
    }
    const warn = [];
    if (total === 0) return { score: 0, total, level: 'empty', label: 'Chưa chọn vai', warn };
    if (pack === 0) warn.push('Không có con sói nào biết cắn: phe Sói không thể thắng.');
    if (pack > 0 && wolfSide * 2 >= total) warn.push('Phe Sói chiếm từ nửa làng trở lên: sói thắng ngay từ đầu.');
    else if (pack > 0 && tooManyWolves(wolfSide, total)) warn.push('Phe Sói quá đông so với làng.');
    if (pack > 0 && pack < minPack(total)) warn.push(`Ít sói quá: ${total} người nên có ít nhất ${minPack(total)} con sói biết cắn.`);
    if (third > 1 && total < 12) warn.push('Dưới 12 người mà có nhiều vai phe thứ ba: dễ loạn và kết thúc sớm.');
    if (counts['hoi-kin'] === 1) warn.push('Hội Kín cần ít nhất 2 người mới có tác dụng.');
    if (has('tien-tri-tap-su') && !has('tien-tri')) warn.push('Có Tiên Tri Tập Sự mà không có Tiên Tri: Tập Sự sẽ lên thay ngay từ đêm đầu.');
    if (has('phap-su') && !has('tien-tri') && !has('tien-tri-tap-su')) warn.push('Có Pháp Sư mà không có Tiên Tri để tìm.');
    if (has('tay-sai') && pack === 0) warn.push('Tay Sai không có bầy sói nào để giúp.');
    if (has('bi-nguyen') && pack === 0) warn.push('Người Bị Nguyền chỉ hóa sói khi có sói cắn.');
    const a = Math.abs(score);
    const side = score > 0 ? 'Làng' : 'Sói';
    let level, label;
    if (a <= 3) { level = 'ok'; label = 'Cân bằng'; }
    else if (a <= 7) { level = 'mild'; label = `Hơi lợi cho phe ${side}`; }
    else { level = 'bad'; label = `Lệch nhiều về phe ${side}`; }
    return { score, total, pack, level, label, warn };
  }

  // Tự cân bằng: giữ nguyên các vai đặc biệt quản trò đã chọn,
  // chỉ đổi số Dân Làng / Ma Sói cho đủ người và điểm gần 0 nhất.
  function autoBalance(counts, n) {
    const c = Object.assign(emptyCounts(), counts);
    const sumAll = () => ROLES.reduce((t, r) => t + (c[r.id] || 0), 0);
    let d = n - sumAll();
    if (d > 0) c['dan-lang'] += d;
    while (d < 0 && c['dan-lang'] > 0) { c['dan-lang']--; d++; }
    const packOf = () => ROLES.filter((r) => r.pack).reduce((t, r) => t + c[r.id], 0);
    // Vẫn thừa vai: bỏ bớt vai sao cho điểm về gần 0 nhất (ưu tiên giữ vai cơ bản và đủ sói)
    while (d < 0) {
      let best = null, bestScore = Infinity;
      for (const r of ROLES) {
        if (!c[r.id] || (r.pack && packOf() <= minPack(n))) continue;
        c[r.id]--;
        const sc = Math.abs(balance(c).score) + (r.group === 'basic' ? 100 : 0);
        c[r.id]++;
        if (sc < bestScore) { bestScore = sc; best = r.id; }
      }
      if (!best) return null;
      c[best]--; d++;
    }
    const wolfSideOf = () => ROLES.filter((r) => r.team === 'wolf').reduce((t, r) => t + c[r.id], 0);
    // Đảm bảo đủ sói tối thiểu trước
    while (packOf() < minPack(n) && c['dan-lang'] > 0 && !tooManyWolves(wolfSideOf() + 1, n)) { c['dan-lang']--; c['ma-soi']++; }
    // Không còn Dân Làng để đổi mà vẫn chưa có sói: thay 1 vai khác bằng Ma Sói
    if (packOf() === 0) {
      let best = null, bestScore = Infinity;
      for (const r of ROLES) {
        if (!c[r.id] || r.pack) continue;
        c[r.id]--; c['ma-soi']++;
        const sc = Math.abs(balance(c).score) + (r.group === 'basic' ? 100 : 0);
        c[r.id]++; c['ma-soi']--;
        if (sc < bestScore) { bestScore = sc; best = r.id; }
      }
      if (!best) return null;
      c[best]--; c['ma-soi']++;
    }
    for (let i = 0; i < 40; i++) {
      const cur = Math.abs(balance(c).score);
      if (cur <= 3) break; // đã cân
      let best = null;
      if (c['dan-lang'] > 0 && !tooManyWolves(wolfSideOf() + 1, n)) { // thêm 1 sói
        c['dan-lang']--; c['ma-soi']++;
        if (Math.abs(balance(c).score) < cur) best = 'up';
        c['dan-lang']++; c['ma-soi']--;
      }
      if (!best && c['ma-soi'] > 0 && packOf() > minPack(n)) { // bớt 1 sói
        c['ma-soi']--; c['dan-lang']++;
        if (Math.abs(balance(c).score) < cur) best = 'down';
        c['ma-soi']++; c['dan-lang']--;
      }
      if (best === 'up') { c['dan-lang']--; c['ma-soi']++; }
      else if (best === 'down') { c['ma-soi']--; c['dan-lang']++; }
      else break;
    }
    // Vẫn lệch nhiều: thay vai đặc biệt bên nặng bằng Dân Làng hoặc Ma Sói (chọn cách cân nhất)
    for (let i = 0; i < 10 && balance(c).level === 'bad'; i++) {
      const lean = Math.sign(balance(c).score);
      let best = null, bestScore = Math.abs(balance(c).score);
      for (const r of ROLES) {
        if (!c[r.id] || r.group === 'basic' || Math.sign(r.power) !== lean) continue;
        if (r.pack && packOf() <= minPack(n)) continue;
        for (const to of ['dan-lang', 'ma-soi']) {
          if (to === 'ma-soi' && tooManyWolves(wolfSideOf() + (r.team === 'wolf' ? 0 : 1), n)) continue;
          c[r.id]--; c[to]++;
          const sc = Math.abs(balance(c).score);
          c[r.id]++; c[to]--;
          if (sc < bestScore) { bestScore = sc; best = [r.id, to]; }
        }
      }
      if (!best) break;
      c[best[0]]--; c[best[1]]++;
    }
    return c;
  }

  function emptyCounts() {
    const c = {};
    ROLES.forEach((r) => { c[r.id] = 0; });
    return c;
  }

  // Gợi ý bộ vai theo số người chơi (vai mới thêm dần khi đông người)
  function suggest(n) {
    const c = emptyCounts();
    if (n <= 0) return c;
    let wolves = n <= 5 ? 1 : n <= 8 ? 2 : n <= 12 ? 3 : n <= 16 ? 4 : 5;
    if (n >= 10) { c['soi-truong-lao'] = 1; wolves -= 1; }
    if (n >= 15) { c['soi-con'] = 1; wolves -= 1; }
    c['ma-soi'] = wolves;
    const add = (id, min) => { if (n >= min) c[id] = 1; };
    add('tien-tri', 3);
    add('bao-ve', 5);
    add('phu-thuy', 6);
    add('tho-san', 8);
    add('than-tinh-yeu', 9);
    add('thi-truong', 11);
    add('gia-lang', 12);
    add('tay-sai', 13);
    add('chan-doi', 14);
    add('tien-tri-tap-su', 16);
    add('muc-su', 17);
    let used = 0;
    for (const k in c) used += c[k];
    c['dan-lang'] = Math.max(0, n - used);
    return autoBalance(c, n) || c;
  }

  // Thẻ ảnh vẽ (.webp). Thẻ vector cũ vẫn còn ở /cards/<id>.svg (tools/make-cards.js)
  const cardUrl = (id) => `/cards/${id}.webp`;

  const api = { TEAMS, ROLES, GROUPS, byId, emptyCounts, suggest, cardUrl, balance, autoBalance };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MaSoi = api;
})(typeof self !== 'undefined' ? self : this);
