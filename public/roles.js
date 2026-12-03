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
    return c;
  }

  // Thẻ ảnh vẽ (.webp). Thẻ vector cũ vẫn còn ở /cards/<id>.svg (tools/make-cards.js)
  const cardUrl = (id) => `/cards/${id}.webp`;

  const api = { TEAMS, ROLES, GROUPS, byId, emptyCounts, suggest, cardUrl };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MaSoi = api;
})(typeof self !== 'undefined' ? self : this);
