// Bộ câu thoại của quản trò – phong cách Gen Z.
// Mỗi mục có vài phiên bản, máy chọn ngẫu nhiên để không bị lặp.
// Câu đọc to không dùng emoji; câu hiện trên màn hình có thể có emoji.
const crypto = require('crypto');

const pick = (arr) => arr[crypto.randomInt(0, arr.length)];
const list = (names) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} và ${names[names.length - 1]}`);

const L = {
  nightStart: (day) => pick([
    `Đêm thứ ${day} đã tới. Tắt đèn đi ngủ.`,
    `Đêm thứ ${day}. Trời tối rồi, cả làng đi ngủ.`,
  ]),

  steps: {
    cupid: {
      label: 'Thần Tình Yêu', icon: '💘',
      wake: [
        'Thần Tình Yêu thức dậy. Chọn hai người để se duyên thành một cặp.',
        'Thần Tình Yêu dậy đi, tới giờ ghép đôi. Chọn hai người trong làng.',
      ],
      sleep: [
        'Thần Tình Yêu đã bắn tên xong, đi ngủ. Hai người được ghép đôi, mở điện thoại xem người ấy của mình là ai.',
        'Ghép đôi xong rồi. Thần Tình Yêu nhắm mắt lại. Ai được ghép thì xem điện thoại để biết người ấy nha.',
      ],
    },
    doppel: {
      label: 'Kẻ Sao Chép', icon: '🪞',
      wake: [
        'Kẻ Sao Chép thức dậy. Chọn một người, khi họ chết bạn sẽ nhận vai của họ.',
        'Kẻ Sao Chép dậy đi, chọn người mà bạn muốn làm bản sao.',
      ],
      sleep: ['Kẻ Sao Chép chọn xong rồi, đi ngủ.', 'Kẻ Sao Chép nhắm mắt lại, chờ thời cơ.'],
    },
    wolf2: {
      label: 'Team Sói (lần 2)', icon: '🐺',
      wake: [
        'Sói Con đã ra đi, cả bầy nổi điên. Sói ơi dậy lại, được cắn thêm một người nữa.',
        'Bầy sói đang cay vì mất Sói Con. Dậy đi, chọn thêm một nạn nhân.',
      ],
      sleep: ['Bầy sói trả thù xong rồi, đi ngủ.', 'Sói cắn thêm xong, nhắm mắt lại.'],
    },
    vampire: {
      label: 'Ma Cà Rồng', icon: '🧛',
      wake: [
        'Ma Cà Rồng thức dậy. Đêm nay muốn hút máu ai?',
        'Ma Cà Rồng ơi, tới giờ ăn khuya rồi. Chọn một người.',
      ],
      sleep: ['Ma Cà Rồng no rồi, quay về quan tài.', 'Ma Cà Rồng chùi mép, đi ngủ.'],
    },
    cult: {
      label: 'Giáo Chủ', icon: '🕯️',
      wake: [
        'Giáo Chủ thức dậy. Kết nạp thêm một người vào giáo phái.',
        'Giáo Chủ dậy đi, đêm nay rủ ai vào đạo?',
      ],
      sleep: ['Giáo Chủ thắp nến xong, đi ngủ.', 'Giáo phái có thêm thành viên. Giáo Chủ nhắm mắt lại.'],
    },
    wolf: {
      label: 'Team Sói', icon: '🐺',
      wake: [
        'Sói ơi dậy đi, tới giờ ăn đêm rồi. Thống nhất chọn một người.',
        'Team Sói dậy đi. Cả bầy chốt đơn một nạn nhân, nhớ là phải cùng một người nha.',
      ],
      sleep: [
        'Sói chốt đơn xong rồi, nhắm mắt lại, diễn tiếp vai người tốt đi.',
        'Team Sói ăn no rồi thì đi ngủ thôi.',
      ],
    },
    guard: {
      label: 'Bảo Vệ', icon: '🛡️',
      wake: [
        'Bảo Vệ thức dậy. Chọn một người để che chắn, đừng để ai bị cook đêm nay.',
        'Bảo Vệ ơi dậy đi, đêm nay bảo kê ai nè?',
      ],
      sleep: [
        'Bảo Vệ hết ca, đi ngủ.',
        'Bảo Vệ chốt rồi, nhắm mắt lại nha.',
      ],
    },
    priest: {
      label: 'Mục Sư', icon: '✝️',
      wake: [
        'Mục Sư thức dậy. Muốn ban phước cho ai thì chọn, không thì để dành.',
        'Mục Sư ơi dậy đi, đêm nay có ban phước không?',
      ],
      sleep: ['Mục Sư đi ngủ.', 'Mục Sư cất sách, nhắm mắt lại.'],
    },
    sorcerer: {
      label: 'Pháp Sư Hắc Ám', icon: '🪄',
      wake: [
        'Pháp Sư Hắc Ám thức dậy. Soi một người xem có phải Tiên Tri không.',
        'Pháp Sư dậy đi, đi săn Tiên Tri nào.',
      ],
      sleep: ['Pháp Sư biết rồi thì đi ngủ.', 'Pháp Sư cất gậy phép, nhắm mắt lại.'],
    },
    seer: {
      label: 'Tiên Tri', icon: '🔮',
      wake: [
        'Tiên Tri dậy check var nào. Soi một người xem có phải sói không.',
        'Tiên Tri thức dậy. Cầm quả cầu lên, soi một người đi.',
      ],
      sleep: [
        'Tiên Tri biết rồi thì giữ bí mật nha, ngủ đi.',
        'Tiên Tri cất quả cầu, nhắm mắt lại.',
      ],
    },
    witch: {
      label: 'Phù Thủy', icon: '🧪',
      wake: [
        'Phù Thủy dậy đi, có drama. Xem ai bị cắn rồi quyết định cứu hay tặng thuốc độc.',
        'Tới lượt Phù Thủy. Cứu người, đầu độc ai đó, hay mặc kệ?',
      ],
      sleep: [
        'Phù Thủy cất thuốc, đi ngủ.',
        'Phù Thủy quyết rồi, nhắm mắt lại nào.',
      ],
    },
  },
  calling: (label) => `Đang gọi: ${label}`,
  othersSleep: () => pick(['Người khác ngủ tiếp nha 😴', 'Ai không được gọi thì cứ ngủ, đừng hóng 🤫']),

  // Người chết (hiện trên màn hình)
  death: {
    night: (n) => pick([`☠️ ${n} đã đi bán muối.`, `☠️ ${n} bay màu trong đêm.`, `☠️ ${n} đã lên bảng đếm số.`]),
    vote: (n) => pick([`⚖️ ${n} bị treo cổ, toang thật sự.`, `⚖️ ${n} bị cả làng cho ra đảo.`, `⚖️ ${n} bị vote đi bán muối.`]),
    love: (n) => pick([`💔 ${n} không sống nổi khi thiếu người ấy, đi bán muối theo luôn.`]),
    bite: (n) => pick([`🧛 ${n} bị hút cạn máu trong đêm.`, `🧛 ${n} bị Ma Cà Rồng ghé thăm, bay màu.`]),
    shot: (n) => pick([`🎯 ${n} ăn trọn viên đạn của Thợ Săn, bay màu!`, `🎯 ${n} bị Thợ Săn kéo theo, xui thôi rồi.`]),
  },
  peacefulNight: () => pick(['😌 Đêm qua chill phết, không ai đi bán muối.', '😌 Đêm qua không ai bay màu. Sói hôm nay ăn chay à?']),

  // Trời sáng (đọc to)
  dawn: (names) => (names.length
    ? pick([
      `Cả làng thức dậy. Đêm qua ${list(names)} đã lên bảng đếm số, xin chia buồn.`,
      `Trời sáng rồi, dậy đi cả làng ơi! Đêm qua, ${list(names)} đã đi bán muối.`,
    ])
    : pick([
      'Trời sáng rồi, dậy đi cả làng ơi! Đêm qua chill phết, không ai đi bán muối.',
      'Cả làng thức dậy. Đêm qua không ai bay màu, sói hôm nay ăn chay à?',
    ])),
  discuss: (time) => pick([
    `Bắt đầu tranh luận nào, ${time} nha. Sói đang ngồi đây và diễn rất có tâm đó.`,
    `Giờ là lúc soi phốt nhau. Các bạn có ${time} để tìm ra con sói đang diễn sâu.`,
  ]),

  // Bỏ phiếu
  voteStart: () => pick([
    'Hết giờ cãi nhau rồi! Mọi người vote xem ai phải ra đảo.',
    'Tới giờ chốt đơn! Vote trên điện thoại xem ai đi bán muối hôm nay.',
  ]),
  voteTitle: (day) => `Kết quả vote ngày ${day}`,
  voteTie: () => pick(['🤝 Hoà phiếu, hôm nay không ai ra đảo. Cãi nãy giờ phí công ghê.']),
  voteNone: () => pick(['😶 Không ai vote ai, sói đang cười thầm đó.']),
  sabotaged: () => '🔀 Có biến! Một lá phiếu đã bị Kẻ Phá Hoại tráo.',
  hanged: (name, extra) => pick([
    `Cả làng đã chốt, ${name} ra đảo!`,
    `${name} bị treo cổ, toang thật sự.`,
  ]) + (extra.length ? ` ${list(extra)} cũng đi theo luôn.` : ''),

  // Hoàng Tử
  princeSaved: (name) => `👑 ${name} là Hoàng Tử! Cả làng tha bổng lần này.`,
  princeSay: (name) => pick([
    `Khoan! ${name} là Hoàng Tử, cả làng không dám treo. Tha lần này thôi đó.`,
    `${name} lộ thân phận Hoàng Tử, thoát chết trong gang tấc.`,
  ]),

  // Kẻ Ngốc
  idiotSaved: (name) => `🤪 ${name} là Kẻ Ngốc! Làng tha cho, nhưng từ giờ ${name} không được vote nữa.`,
  idiotSay: (name) => pick([
    `Khoan đã! ${name} lật bài: Kẻ Ngốc. Treo người ngốc thì ai nỡ. Tha, nhưng từ giờ cấm vote.`,
    `${name} hóa ra là Kẻ Ngốc. Làng tha mạng, đổi lại ${name} mất quyền bỏ phiếu.`,
  ]),

  // Hồn Ma
  ghostLine: (letter) => `👻 Hồn Ma nhắn: “${letter}”`,
  ghostSay: (letter) => `Hồn Ma để lại một chữ: ${letter}.`,

  // Thợ Săn
  hunterCall: (name) => pick([
    `Khoan đã! ${name} là Thợ Săn, trước khi đi bán muối được kéo theo một người.`,
  ]),
  hunterShot: (names) => (names.length ? `Pằng! Thợ Săn đã bắn bay màu ${list(names)}.` : 'Thợ Săn hiền quá, không bắn ai.'),
  hunterNoShot: () => '🎯 Thợ Săn hiền quá, không bắn ai.',

  // Kết thúc
  winTitle: (w) => ({
    wolf: '🐺 Team Sói thắng!', village: '🏡 Dân Làng thắng!', love: '💘 Cặp Đôi thắng!',
    vampire: '🧛 Ma Cà Rồng thắng!', cult: '🕯️ Giáo Phái thắng!', tanner: '🪢 Kẻ Chán Đời thắng!',
  }[w]),
  winSay: (w) => ({
    wolf: 'Game over! Team Sói ăn sạch cả làng. Phe Ma Sói chiến thắng!',
    village: 'Game over! Phe ác đã đi bán muối hết. Phe Dân Làng chiến thắng!',
    love: 'Game over! Cả làng đi bán muối hết, chỉ còn lại hai người yêu nhau. Cặp Đôi chiến thắng!',
    vampire: 'Game over! Ma Cà Rồng hút cạn cả làng. Ma Cà Rồng chiến thắng!',
    cult: 'Game over! Cả làng đã vào đạo hết rồi. Giáo Phái chiến thắng!',
    tanner: 'Game over! Kẻ Chán Đời được toại nguyện khi bị treo cổ. Hắn thắng một mình, cả làng thua!',
  }[w]),
};

module.exports = L;
