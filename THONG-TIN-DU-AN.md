# Ma Sói – Thông tin chạy dự án

Game Ma Sói (Werewolf) chơi trên điện thoại, **máy tự làm quản trò**: một màn hình chung (máy tính/TV) đọc lời dẫn, đếm giờ, chuyển đêm/ngày; người chơi quét QR để vào phòng, nhận vai và hành động ngay trên điện thoại.

| | |
|---|---|
| Bản chạy trên web | https://ma-soi-6je0.onrender.com |
| Xem bộ bài | https://ma-soi-6je0.onrender.com/the-bai.html |
| Mã nguồn | https://github.com/dang123456djads/MaSOi (nhánh `main`) |
| Thư mục trên máy | `D:\MaSoi` |

---

## 1. Yêu cầu

- **Node.js 18 trở lên** (kiểm tra: `node -v`).
- Máy quản trò nên mở bằng **Microsoft Edge** để có giọng đọc tiếng Việt (HoaiMy / NamMinh). Trình duyệt khác cần cài giọng Tiếng Việt trong Windows (Cài đặt → Thời gian & ngôn ngữ → Giọng nói). Không có giọng Việt thì app chỉ hiện chữ.
- Thư viện (tự cài qua `npm`): `express`, `socket.io`, `qrcode`. Riêng `socket.io-client` chỉ dùng cho người chơi ảo khi test.

---

## 2. Chạy trên máy (mạng nội bộ)

```powershell
cd D:\MaSoi
npm install
npm start
```

Hoặc nhấp đúp `start.bat`.

- Trang **quản trò**: http://localhost:3000
- Trang **người chơi**: `http://<IP-máy>:3000/play?room=<mã phòng>` (quét QR là vào thẳng).
- Điện thoại phải **cùng Wi-Fi** với máy tính. Lần đầu chạy, Windows hỏi tường lửa → chọn **Allow** cho mạng *Private*.
- QR ra sai IP (máy có nhiều card mạng): chọn lại ở mục **Địa chỉ mạng** trên trang quản trò, hoặc đặt biến `PUBLIC_URL`.

### Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `3000` | Cổng server |
| `PUBLIC_URL` | (trống) | Ép địa chỉ dùng trong mã QR, ví dụ `https://ma-soi-6je0.onrender.com` |

Đổi cổng trên Windows:

```powershell
$env:PORT = 8080; npm start
```

---

## 3. Chạy trên web (Render)

Dự án đã có sẵn `render.yaml`, Render tự đọc:

- Gói **free**, build `npm ci --omit=dev`, chạy `node server.js`, kiểm tra sống qua `/healthz`.
- Khi chạy trên tên miền thật, QR tự trỏ về tên miền đó → người chơi dùng 4G hay Wi-Fi nào cũng vào được.

### Cập nhật bản web

Mỗi lần đẩy code lên nhánh `main`, Render **tự build lại** (khoảng 1–3 phút):

```powershell
git add -A
git commit -m "Mô tả thay đổi"
git push origin main
```

### Lưu ý gói miễn phí

- Server **ngủ sau ~15 phút** không ai vào; lần mở đầu tiên mất khoảng 30–60 giây để thức dậy.
- Phòng chơi nằm **trong bộ nhớ server**: server khởi động lại (deploy mới, ngủ dậy) là mất phòng đang có → chỉ cần tạo phòng mới.

---

## 4. Cách chơi (luồng một ván)

1. Quản trò mở trang chủ → hiện **mã QR + mã phòng 4 số** (bấm QR để phóng to).
2. Người chơi quét QR → nhập tên → vào sảnh chờ. Quản trò có thể **khoá phòng** khi đủ người.
3. Quản trò chọn bộ vai (hoặc **Gợi ý tự động** / **⚖️ Tự cân bằng**). Tổng số vai phải bằng số người → **Phân vai**.
4. Mỗi người chạm lá bài trên điện thoại để lật xem vai.
5. Quản trò bấm **▶ Bắt đầu chơi**. Từ đây máy tự điều khiển:
   - **Đêm:** gọi từng vai theo thứ tự (xem mục 6). Vai đã chết vẫn được "gọi giả" vài giây để không lộ ai đã chết.
   - **Sáng:** công bố người chết và chữ của Hồn Ma. Thông tin riêng (kết quả soi, Lão Mất Ngủ…) chỉ hiện trên điện thoại người đó.
   - **Thảo luận** → **Bỏ phiếu** → **Công bố kết quả**. Hoà phiếu thì không ai chết.
   - Lặp lại cho tới khi có phe thắng.
6. Nút **Bỏ qua bước này** để đi tiếp khi ai đó quá chậm; **Về sảnh** để chơi ván mới.

Tải lại trang không mất vai (token lưu trên trình duyệt của từng người).

### Thời gian mặc định

| Giai đoạn | Giây |
|---|---|
| Mỗi vai ban đêm | 30 |
| Thảo luận ban ngày | 120 |
| Bỏ phiếu | 60 |
| Hiện kết quả bỏ phiếu | 12 |
| Thợ Săn chọn người bắn | 30 |

Ba mục đầu (đêm, thảo luận, bỏ phiếu) chỉnh được trên bàn quản trò trước khi bắt đầu; hai mục sau sửa trong `game.js`.

Tuỳ chọn **lộ vai khi chết**: bật thì người chết bị công bố vai.

---

## 5. Bộ vai (27 vai, 6 phe)

**Phe:** Dân Làng · Ma Sói · Cặp Đôi · Ma Cà Rồng · Giáo Phái · Kẻ Chán Đời (một mình).

Cột **Điểm** là điểm cân bằng (xem mục 7): dương giúp phe Làng, âm giúp phe Sói/phe thứ ba. Cột **Tối đa** để trống là không giới hạn.

### Cơ bản
| Vai | Phe | Điểm | Tối đa | Chức năng |
|---|---|---|---|---|
| Ma Sói | Ma Sói | −6 | | Mỗi đêm cùng cả bầy thống nhất chọn 1 người để cắn. |
| Dân Làng | Dân Làng | +1 | | Không có chức năng. Tìm ra sói và vote treo cổ. |
| Tiên Tri | Dân Làng | +7 | 1 | Mỗi đêm soi 1 người xem có phải sói không. |
| Bảo Vệ | Dân Làng | +3 | 1 | Mỗi đêm che 1 người khỏi bị cắn, không trùng người 2 đêm liền. |
| Phù Thủy | Dân Làng | +4 | 1 | 1 lọ cứu (người bị sói cắn) + 1 lọ độc. Mỗi lọ 1 lần, mỗi đêm tối đa 1 lọ. |
| Thợ Săn | Dân Làng | +3 | 1 | Khi chết được bắn 1 người chết theo. |

### Dân làng mở rộng
| Vai | Phe | Điểm | Tối đa | Chức năng |
|---|---|---|---|---|
| Thần Tình Yêu | Dân Làng | −3 | 1 | Đêm đầu ghép 2 người thành Cặp Đôi, sống chết có nhau. Ghép Sói với người phe khác thì cặp thành phe riêng, thắng khi là 2 người sống cuối cùng. |
| Thị Trưởng | Dân Làng | +2 | 1 | Phiếu vote tính gấp đôi. |
| Già Làng | Dân Làng | +3 | 1 | Lần đầu bị sói cắn vẫn sống. |
| Hoàng Tử | Dân Làng | +3 | 1 | Lần đầu bị vote treo cổ thì lộ vai và được tha. |
| Tiên Tri Tập Sự | Dân Làng | +4 | 1 | Tiên Tri chết thì lên thay. |
| Hội Kín | Dân Làng | +2 mỗi người | 3 | Các thành viên biết mặt nhau là người tốt. Nên dùng 2–3 người. |
| Lão Mất Ngủ | Dân Làng | +2 | 1 | Mỗi sáng biết đêm qua có ai "ghé thăm" mình không (không biết là ai). |
| Kẻ Ngốc | Dân Làng | +2 | 1 | Lần đầu bị vote treo cổ thì được tha nhưng mất quyền vote. Chết bình thường nếu bị cắn/bắn/đầu độc. |

### Phe Sói mở rộng
| Vai | Phe | Điểm | Tối đa | Chức năng |
|---|---|---|---|---|
| Sói Trưởng Lão | Ma Sói | −7 | 1 | Bầy chọn khác nhau thì lựa chọn của Trưởng Lão là quyết định. |
| Sói Con | Ma Sói | −8 | 1 | Chết thì đêm sau cả bầy được cắn 2 người. |
| Pháp Sư Hắc Ám | Ma Sói | −5 | 1 | Không cắn, không biết bầy. Mỗi đêm soi tìm Tiên Tri. |
| Tay Sai | Ma Sói | −5 | 1 | Biết mặt bầy sói, sói không biết mình. Tiên Tri soi ra người thường. |
| Kẻ Phá Hoại | Ma Sói | −3 | 1 | 1 lần/ván: tráo phiếu của 1 người thành giống phiếu của mình (chỉ tráo phiếu, không đổi vai). |
| Người Bị Nguyền | Dân Làng | −3 | 1 | Bị sói cắn thì không chết mà hoá sói. |
| Người Lai Sói | Dân Làng | −2 | 1 | Người tốt nhưng Tiên Tri soi ra Sói. |

### Phe thứ ba
| Vai | Phe | Điểm | Tối đa | Chức năng |
|---|---|---|---|---|
| Kẻ Chán Đời | Một mình | −2 | 1 | Thắng một mình nếu bị vote treo cổ. |
| Ma Cà Rồng | Ma Cà Rồng | −7 | 1 | Mỗi đêm hút máu 1 người (chết). Sói cắn không chết. Thắng khi chỉ còn mình và tối đa 1 người. Hợp bàn từ 12 người. |
| Giáo Chủ | Giáo Phái | −5 | 1 | Mỗi đêm kết nạp 1 người (họ không biết). Thắng khi mọi người còn sống đều vào đạo. |

### Vai gây rối
| Vai | Phe | Điểm | Tối đa | Chức năng |
|---|---|---|---|---|
| Kẻ Sao Chép | Dân Làng (đổi theo) | −2 | 1 | Đêm đầu chọn 1 người; người đó chết thì nhận vai và phe của họ. |
| Mục Sư | Dân Làng | +3 | 1 | 1 lần/ván ban phước: người đó thoát chết 1 đêm. |
| Hồn Ma | Dân Làng | +2 | 1 | Chết rồi mỗi đêm gửi 1 chữ cái cho cả làng. |

---

## 6. Thứ tự gọi ban đêm

Chỉ gọi các bước có vai trong bộ bài:

1. Thần Tình Yêu *(chỉ đêm 1)*
2. Kẻ Sao Chép *(chỉ đêm 1)*
3. Ma Sói (cả bầy)
4. Ma Sói cắn lần 2 *(chỉ khi Sói Con vừa chết)*
5. Ma Cà Rồng
6. Giáo Chủ
7. Bảo Vệ
8. Mục Sư
9. Tiên Tri (hoặc Tiên Tri Tập Sự đã lên thay)
10. Pháp Sư Hắc Ám
11. Phù Thủy

Hồn Ma (đã chết) gửi chữ trong lúc đêm diễn ra.

### Điều kiện thắng (máy tự xét, theo thứ tự)
1. **Giáo Phái:** mọi người còn sống đều vào đạo.
2. **Cặp Đôi:** chỉ còn 2 người trong cặp (khi cặp khác phe).
3. **Ma Cà Rồng:** Ma Cà Rồng sống và còn ≤ 2 người. Khi Ma Cà Rồng còn sống, Làng và Sói chưa thể thắng.
4. **Dân Làng:** hết sói biết cắn.
5. **Ma Sói:** số người phe Sói ≥ số người còn lại.
6. **Kẻ Chán Đời:** thắng ngay khi bị vote treo cổ.

---

## 7. Cân bằng bộ vai

Trên bàn quản trò, mỗi vai hiện điểm cân bằng; thanh **⚖️** dưới bảng vai cộng điểm cả bộ:

| Tổng điểm | Đánh giá |
|---|---|
| −3 đến +3 | Cân bằng |
| ±4 đến ±7 | Hơi lợi cho một phe |
| Ngoài ±7 | Lệch nhiều |

Thanh còn gợi ý vai nên bớt/thêm và cảnh báo bộ vai hỏng: không có sói, quá ít sói (cần ít nhất 1 sói cho mỗi 6 người), phe Sói chiếm từ nửa làng, nhiều vai phe thứ ba khi dưới 12 người, Hội Kín chỉ 1 người, Pháp Sư/Tiên Tri Tập Sự mà không có Tiên Tri…

- **⚖️ Tự cân bằng:** giữ các vai quản trò đã chọn, chỉ chỉnh số Ma Sói / Dân Làng cho đủ người và điểm về gần 0. Thừa vai hoặc lệch quá nặng thì bỏ/thay bớt vai đặc biệt và báo tên vai đã bỏ.
- **Gợi ý tự động:** chọn bộ vai theo số người (vai mới thêm dần khi đông người) rồi tự cân bằng.

Điểm dựa theo cách chấm phổ biến của Ultimate Werewolf, chỉnh trong bảng `POWER` ở `public/roles.js`.

---

## 8. Cấu trúc mã nguồn

```
D:\MaSoi
├── server.js           Express + Socket.io: tạo phòng, QR, nhận/gửi sự kiện, giữ phòng trong bộ nhớ
├── game.js             Bộ máy luật chơi (máy trạng thái đêm/ngày/vote, xử lý chết, xét thắng)
├── lines.js            Lời dẫn quản trò (giọng Gen Z tự nhiên), thông báo sáng/vote/thắng
├── bots.js             Người chơi ảo để test
├── render.yaml         Cấu hình deploy Render
├── start.bat           Chạy nhanh trên Windows
├── tools/
│   └── make-cards.js   Vẽ thẻ vector dự phòng (public/cards/*.svg)
└── public/
    ├── host.html/.js/.css   Trang quản trò (màn hình chung)
    ├── play.html/.js/.css   Trang người chơi (điện thoại)
    ├── roles.js             Danh sách vai, phe, điểm cân bằng, gợi ý, tự cân bằng (dùng chung server + trình duyệt)
    ├── the-bai.html         Trang xem toàn bộ bộ bài
    ├── style.css            CSS dùng chung
    └── cards/               Lá bài: <id>.webp (ảnh vẽ, game dùng) + <id>.svg (vector dự phòng)
```

### Đường dẫn HTTP

| Đường dẫn | Nội dung |
|---|---|
| `/` | Trang quản trò |
| `/play?room=<mã>` | Trang người chơi |
| `/the-bai.html` | Xem bộ bài |
| `/api/info` | Danh sách địa chỉ dùng cho QR |
| `/api/qr` | Ảnh mã QR |
| `/healthz` | Kiểm tra server sống (Render dùng) |

### Sự kiện Socket.io

| Bên gửi | Sự kiện | Việc làm |
|---|---|---|
| Quản trò | `host:create` / `host:resume` | Tạo phòng / vào lại phòng cũ |
| Quản trò | `host:assign` | Phân vai theo bộ vai đã chọn |
| Quản trò | `host:start` / `host:skip` / `host:stop` | Bắt đầu, bỏ qua bước, dừng ván |
| Quản trò | `host:reset` | Về sảnh |
| Quản trò | `host:kick` / `host:toggleDead` / `host:lock` | Mời ra, đánh dấu chết, khoá phòng |
| Người chơi | `player:join` / `player:leave` | Vào / rời phòng |
| Người chơi | `player:act` | Hành động (cắn, soi, cứu, vote, ghép đôi…) |
| Server | `player:state` | Gửi trạng thái riêng cho từng người (chỉ thấy thông tin được phép) |

---

## 9. Kiểm thử

Thêm người chơi ảo vào phòng (tự hành động ngẫu nhiên):

```powershell
node bots.js <mã phòng> 10
```

Thêm vào bản web:

```powershell
node bots.js <mã phòng> 10 https://ma-soi-6je0.onrender.com
```

Cần `npm install` đầy đủ (có devDependencies) để chạy bots.

---

## 10. Tuỳ chỉnh thường gặp

| Muốn đổi | Sửa ở |
|---|---|
| Tên, mô tả, phe, số lượng tối đa của vai | `public/roles.js` → `ROLES` |
| Điểm cân bằng | `public/roles.js` → `POWER` |
| Gợi ý bộ vai theo số người | `public/roles.js` → `suggest()` |
| Lời dẫn của quản trò | `lines.js` |
| Thời gian mặc định | `game.js` → đầu file (`nightSec`, `discussSec`…) |
| Thứ tự gọi đêm | `game.js` → `nightOrder()` |
| Ảnh lá bài | Thay `public/cards/<id>.webp` (tỉ lệ khoảng 3:5 hoặc 3:4, rộng ~720px) |

Mã vai (`id`) dùng làm tên file ảnh: `ma-soi`, `dan-lang`, `tien-tri`, `bao-ve`, `phu-thuy`, `tho-san`, `than-tinh-yeu`, `thi-truong`, `gia-lang`, `hoang-tu`, `tien-tri-tap-su`, `hoi-kin`, `lao-mat-ngu`, `ke-ngoc`, `soi-truong-lao`, `soi-con`, `phap-su`, `tay-sai`, `ke-pha-hoai`, `bi-nguyen`, `nguoi-lai`, `chan-doi`, `ma-ca-rong`, `giao-chu`, `sao-chep`, `muc-su`, `hon-ma`.

---

## 11. Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| Điện thoại quét QR không vào được (chạy trên máy) | Kiểm tra cùng Wi-Fi; cho phép Node qua tường lửa; chọn đúng **Địa chỉ mạng**. |
| Mở web lâu mới lên | Server Render đang ngủ, chờ 30–60 giây. |
| Đang chơi bỗng mất phòng | Server vừa khởi động lại (deploy mới / ngủ dậy). Tạo phòng mới. |
| Không có giọng đọc | Mở bằng Edge, hoặc cài giọng Tiếng Việt cho Windows. |
| Không bấm được **Phân vai** | Tổng số vai chưa bằng số người chơi (xem dòng báo dưới bảng vai). |

---

## 12. Hiệu ứng

`public/fx.js` (dùng chung) + CSS trong `public/style.css`, `play.css`, `host.css`:

- Lật thẻ 3D có vòng sáng và tia lửa theo màu phe, hào quang sau lá bài, chia bài bay xuống.
- Màn chuyển cảnh: đêm (mặt trăng, sao, mây), ngày (mặt trời), bỏ phiếu.
- Thông báo hiện lần lượt, thanh vote chạy dài, người vừa chết loé đỏ, chớp đỏ khi bản thân chết.
- Hết game: pháo giấy cho bên thắng.
- Tự tắt khi máy bật "giảm chuyển động" (prefers-reduced-motion).

---

## 13. Tình trạng hiện tại

- Bản web có: 27 vai, thẻ ảnh vẽ, Kẻ Ngốc mất quyền vote, thanh cân bằng ⚖️ + Tự cân bằng, hiệu ứng.
- Điểm cân bằng chưa được kiểm chứng bằng ván chơi thật; chơi thử rồi chỉnh trong `POWER`.
