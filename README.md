# Cupinn – Phiếu cupping mô tả

Web cupping chạy trên GitHub Pages: https://cupinn.github.io

- **Cupping:** mỗi người cup trên điện thoại, mỗi mẫu một tab, chuyển mẫu lúc nào cũng được. Dữ liệu tự lưu trên máy cho đến khi bấm "Gửi kết quả".
- **Tạo event:** người chủ trì nhập tên sự kiện và danh sách mẫu, sự kiện được lưu vào tab Events của Google Sheet. Mọi người mở web, chọn tên sự kiện, nhập tên mình rồi bắt đầu cup. Muốn ẩn một sự kiện khỏi danh sách, sửa cột `active` thành `FALSE` trong tab Events.
- **Kết quả:** gom phiếu của mọi người trong cùng event: điểm cường độ trung bình, số người chọn từng nốt hương, vị chủ đạo, tính chất, dấu hiệu lỗi, nốt vị và ghi chú. Có nút tải CSV.

Phiếu dựa trên SCA CVA Descriptive Form: chỉ mô tả cường độ, không chấm hay – dở.

## Kết nối Google Sheet (làm một lần)

1. Tạo một Google Sheet mới, đặt tên ví dụ "Cupinn – Dữ liệu".
2. Trong Sheet: **Tiện ích mở rộng → Apps Script**. Xoá code mẫu, dán toàn bộ nội dung file `Code.gs` (không để trong repo vì có mật khẩu truy cập; xin file từ người quản lý), bấm Lưu.
3. Bấm **Triển khai → Tùy chọn triển khai mới**, chọn loại **Ứng dụng web**:
   - Thực thi dưới danh nghĩa: **Tôi**
   - Ai có quyền truy cập: **Bất kỳ ai**
4. Bấm Triển khai, cấp quyền khi Google hỏi, rồi copy **URL ứng dụng web** (dạng `https://script.google.com/macros/s/.../exec`).
5. Mở file `config.js` trong repo, dán URL vào `API_URL`, commit.

Mỗi sự kiện có mật khẩu riêng, đặt ngay lúc tạo sự kiện. Mật khẩu dùng để xem kết quả và để sửa sự kiện đó.

Khi sửa `Code.gs` về sau: **Triển khai → Quản lý triển khai → Chỉnh sửa → Phiên bản mới**, để giữ nguyên URL.

## Lưu ý

- Mỗi người cup gửi lại bao nhiêu lần cũng được, lần sau ghi đè lần trước (theo event + tên người cup + mã mẫu).
- Kết quả gom theo thứ tự mẫu Coffee 1, Coffee 2… của sự kiện, nên mọi người cần chọn đúng sự kiện người chủ trì đã tạo.
- Ai có link web đều xem được trang Kết quả.
