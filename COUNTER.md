# Bán vé tại quầy — phạm vi hiện tại

Nhánh `phuong`. Mã dùng cùng cấu trúc routes → controller → service → model, EJS, CSS và JavaScript thuần của dự án.

Đã có: chọn phim và suất chiếu tại rạp trực ca, sơ đồ ghế thật, giữ/nhả ghế có thời hạn, chọn đủ cặp Couple, tối đa 8 vị trí, chọn đồ ăn (0–10 mỗi món), tổng tiền dự kiến và cập nhật trạng thái ghế mỗi 15 giây.

Thanh toán chưa triển khai theo yêu cầu. Nút “Thanh toán và in vé” bị vô hiệu hóa; không tạo đơn, vé, thanh toán hoặc gọi SePay.

## Chạy với database test riêng

```powershell
cd E:\N5_DACN\gocinema
npm run counter:dbtest
npm run dev:counter:test
```

Mở http://localhost:3001/staff/counter. Tài khoản mẫu `staff1@gocinema.vn`, mật khẩu `Demo12345`. Mở ca ở `/staff/shift` trước khi vào quầy.

`counter:dbtest` **khởi tạo lại toàn bộ database `gocinema_counter_dbtest`** từ schema/seed và thêm suất chiếu mẫu trong tương lai. Script cố định tên DB test, không nhận tên DB từ tham số, không sửa database chính hay schema.sql. Chỉ chạy khi muốn làm mới dữ liệu test.

```powershell
npm run test:counter
```

Kiểm thử cũng khởi tạo lại database riêng đó. Không chạy khi đang xem demo trên database test vì dữ liệu và ca sẽ bị thay thế. Sau kiểm thử, mở lại ca trước khi xem giao diện.

`npm run dev` vẫn dùng database trong `.env`, chạy tại cổng 3000. Không đổi `.env` để thử tính năng; dùng cổng 3001 với lệnh ở trên.

## Thiết kế

Tham chiếu Figma `FnBLe6VEHb0o6y0rAIKnPf`, nhóm bán vé tại quầy: chọn phim/suất, sơ đồ ghế, danh sách đồ ăn ở cột trái, tóm tắt đơn và nút đỏ bên phải. Dùng sidebar/topbar hiện có, bố cục hai cột trên desktop và một cột trên điện thoại.

Giá tổng hiện là dự kiến để xem lựa chọn. Khi triển khai thanh toán, cần tính lại toàn bộ giá ở server, kiểm tra ghế giữ còn hạn, khóa ca và ghi đơn/vé/thanh toán trong transaction.
