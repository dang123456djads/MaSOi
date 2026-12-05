# Ma Sói – quét QR nhận vai

## Chạy
Nhấp đúp `start.bat` (hoặc `npm install` rồi `npm start`). Trình duyệt sẽ mở trang **quản trò** tại http://localhost:3000.

Điện thoại phải dùng **cùng Wi-Fi** với máy tính. Lần đầu chạy, Windows hỏi tường lửa: chọn **Allow** cho mạng *Private*.

## Cách chơi
1. Quản trò mở trang chủ → hiện mã QR + mã phòng 4 số (bấm vào QR để phóng to).
2. Người chơi quét QR → nhập tên → vào sảnh chờ.
3. Quản trò chỉnh bộ vai (hoặc bấm **Gợi ý tự động**), tổng số vai phải bằng số người → **Phân vai**.
   - Mỗi vai có điểm cân bằng (dương giúp phe Làng, âm giúp phe Sói). Thanh **⚖️** dưới bảng vai cho biết bộ vai đang nghiêng về phe nào, kèm gợi ý vai nên thêm/bớt và cảnh báo (thiếu sói, sói quá đông...).
   - **⚖️ Tự cân bằng** giữ các vai bạn đã chọn, chỉ chỉnh số Ma Sói / Dân Làng cho đủ người và điểm về gần 0. Thừa vai hoặc lệch quá nặng thì nó bỏ/thay bớt vai đặc biệt và báo tên vai đã bỏ.
4. Mỗi người chạm lá bài trên điện thoại để lật xem vai. Ma Sói thấy đồng bọn.
5. Quản trò bấm **Hiện vai** để xem bảng vai + thứ tự gọi đêm, **Loại** để đánh dấu người chết, **Phân vai lại** / **Về sảnh** để chơi ván mới.

Tải lại trang không mất vai (lưu trên trình duyệt). Dữ liệu phòng nằm trong bộ nhớ máy chủ – tắt server là mất phòng.

## Quản trò tự động
Sau khi phân vai, bấm **▶ Bắt đầu chơi**. Máy tính trở thành màn hình chung: đọc lời dẫn, đếm giờ, tự chuyển đêm/ngày.
Mọi hành động làm trên điện thoại:
- **Đêm:** Ma Sói cùng bỏ phiếu cắn (thấy phiếu của nhau; Trưởng Lão quyết định cuối), Bảo Vệ chọn người bảo vệ (không trùng 2 đêm liền), Tiên Tri soi phe, sau đó Phù Thủy biết ai bị cắn và chọn cứu / đầu độc / bỏ qua.
- **Ngày:** công bố người chết → thảo luận → cả làng bỏ phiếu treo cổ (hoà phiếu thì không ai chết). Kẻ Phá Hoại được đổi phiếu 1 người, 1 lần/ván.
- 27 vai, chia 5 nhóm trên bàn quản trò: Cơ bản, Dân làng mở rộng, Phe Sói mở rộng, Phe thứ ba (Kẻ Chán Đời, Ma Cà Rồng, Giáo Chủ), Vai gây rối (Kẻ Sao Chép, Mục Sư, Hồn Ma). Luật từng vai ghi trên lá bài và trong `public/roles.js`.
- Máy tự xét thắng thua cho 6 phe: Dân Làng, Ma Sói, Cặp Đôi, Ma Cà Rồng, Giáo Phái, Kẻ Chán Đời.
- Nút **Bỏ qua bước này** để đi tiếp khi ai đó chậm.

**Giọng đọc:** cần giọng tiếng Việt. Mở trang quản trò bằng **Microsoft Edge** (có giọng HoaiMy/NamMinh), hoặc cài giọng Tiếng Việt trong Cài đặt Windows → Thời gian & ngôn ngữ → Giọng nói. Không có giọng Việt thì app chỉ hiện chữ, không đọc bằng giọng nước ngoài.

**Người chơi ảo để test:** `node bots.js <mã phòng> <số người>` – họ tự hành động ngẫu nhiên.

## Tuỳ chỉnh
- Vai, phe, mô tả, thứ tự gọi đêm, gợi ý theo số người: `public/roles.js`
- Lá bài: ảnh vẽ `public/cards/<id>.webp` (game dùng bộ này). Bản vector dự phòng `public/cards/<id>.svg` tạo bằng `node tools/make-cards.js`.
- Đổi cổng: `set PORT=8080` trước khi chạy. Nếu QR ra sai địa chỉ IP, chọn lại ở mục *Địa chỉ mạng* trên trang quản trò, hoặc đặt `PUBLIC_URL`.

## Chạy trên web (Render, miễn phí)

1. Đẩy thư mục này lên một repo GitHub.
2. Vào https://render.com → **New → Blueprint** → chọn repo đó (Render tự đọc `render.yaml`).
3. Chờ build xong, mở link dạng `https://ma-soi-xxxx.onrender.com` bằng Edge trên máy quản trò.
   Mã QR sẽ tự trỏ về tên miền này, người chơi dùng 4G hay Wi-Fi nào cũng vào được.

Lưu ý: gói miễn phí sẽ "ngủ" sau ~15 phút không ai truy cập; lần mở đầu tiên mất khoảng 1 phút để thức dậy.
Server khởi động lại thì các phòng đang có sẽ mất, chỉ cần tạo phòng mới.
