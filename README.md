# 🎬 GoCinema

Hệ thống đặt vé xem phim trực tuyến và bán vé tại quầy, xây dựng bằng **Node.js + Express + EJS + MySQL**. Dự án có 3 nhóm người dùng: **Khách hàng**, **Nhân viên rạp** và **Quản trị viên**, với phân quyền chi tiết theo từng chức năng.

**Demo:** `https://gocine.onrender.com` (chạy trên gói miễn phí nên lần truy cập đầu có thể mất khoảng 1 phút để khởi động / đã dùng cron-job để đánh thức web)

## Mục lục

- [Tính năng](#tính-năng)
- [Công nghệ sử dụng](#công-nghệ-sử-dụng)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Yêu cầu hệ thống](#yêu-cầu-hệ-thống)
- [Chạy dự án ở máy cá nhân](#chạy-dự-án-ở-máy-cá-nhân)
- [Chạy bằng Docker](#chạy-bằng-docker)
- [Biến môi trường](#biến-môi-trường)
- [Tài khoản dùng thử](#tài-khoản-dùng-thử)
- [Các lệnh npm](#các-lệnh-npm)
- [Cơ sở dữ liệu](#cơ-sở-dữ-liệu)
- [Phân quyền](#phân-quyền)
- [Luồng đặt vé và thanh toán](#luồng-đặt-vé-và-thanh-toán)
- [Deploy miễn phí](#deploy-miễn-phí)
- [Bảo mật](#bảo-mật)
- [Kiểm thử](#kiểm-thử)
- [Quy ước commit](#quy-ước-commit)

## Tính năng

### Khách hàng
- Đăng ký, đăng nhập, quên mật khẩu (gửi link đặt lại qua email), đổi mật khẩu bằng mã OTP qua email.
- Xem danh sách phim đang chiếu / sắp chiếu, tìm kiếm phim, xem chi tiết phim (kèm trailer), xem thông tin rạp.
- Đặt vé theo luồng: chọn rạp → phim → suất chiếu → chọn ghế → chọn đồ ăn → áp mã khuyến mãi → thanh toán.
- Giữ ghế tạm thời (mặc định 8 phút) có đồng hồ đếm ngược, tự nhả ghế khi hết hạn.
- Thanh toán qua cổng **SePay** (môi trường Sandbox) hoặc **mock** để dev/test.
- Nhận vé điện tử có mã QR qua email, gửi lại email vé, hủy đơn chưa thanh toán.
- Xem lịch sử đơn hàng, quản lý hồ sơ cá nhân.

### Nhân viên (STAFF)
- Mở / đóng **ca làm việc** (bắt buộc mở ca trước khi bán vé tại quầy).
- **Bán vé tại quầy**: chọn suất, giữ ghế, thanh toán (tiền mặt, thẻ, ví điện tử, chuyển khoản), in vé.
- **Soát vé** bằng mã vé / QR (mở soát vé trước giờ chiếu 60 phút).
- **Xử lý vé**: tra cứu, xem chi tiết, in lại vé.
- Xem lịch chiếu và tình trạng ghế.

### Quản trị viên (ADMIN)
- Quản lý phim, thể loại (kèm upload poster), rạp, phòng chiếu, sơ đồ ghế.
- Quản lý suất chiếu, bảng giá vé (theo loại ghế, loại ngày: ngày thường / cuối tuần / ngày lễ), đồ ăn, khuyến mãi (giảm theo % hoặc số tiền).
- Quản lý đơn hàng (lọc, xem chi tiết, hủy đơn, xuất CSV).
- Quản lý tài khoản (tạo, cập nhật, khóa/mở khóa, gửi lại lời mời) và **phân quyền** theo vai trò.
- Báo cáo thống kê doanh thu, xuất CSV.

### Tác vụ nền
Chạy mỗi phút bằng `node-cron`: hủy đơn quá hạn thanh toán, sau đó nhả các ghế hết hạn giữ.

## Công nghệ sử dụng

| Thành phần | Công nghệ |
|---|---|
| Backend | Node.js, Express 4 |
| View | EJS, express-ejs-layouts, Bootstrap Icons |
| CSDL | MySQL 8 / TiDB (`mysql2`), session lưu trong MySQL (`express-mysql-session`) |
| Xác thực | `express-session`, `bcrypt` / `bcryptjs`, `jsonwebtoken` |
| Validate | `express-validator` |
| Bảo mật | `helmet`, CSRF token, `express-rate-limit` |
| Upload | `multer` (poster phim, ảnh đồ ăn) |
| Email / QR | `nodemailer` (SMTP: Gmail hoặc Mailjet), `qrcode` |
| Thanh toán | SePay (Sandbox), mock provider |
| Đóng gói / hạ tầng | Docker, Docker Compose, Render, TiDB Cloud |
| Kiểm thử | Jest, Supertest |

## Cấu trúc thư mục

```
GoCinema/
├── Dockerfile                # Image chạy ứng dụng
├── .dockerignore
├── docker-compose.yml        # MySQL 8 (cổng 3307) + Adminer (cổng 8080) cho môi trường dev
├── render.yaml               # Blueprint deploy lên Render
├── DEPLOY.md                 # Ghi chú deploy
├── .env.example              # Mẫu biến môi trường
├── jest.config.js
├── public/                   # File tĩnh: css, js, images (poster, đồ ăn)
└── src/
    ├── server.js             # Điểm khởi động: kết nối DB, chạy app, bật job nền
    ├── app.js                # Cấu hình Express, middleware, routes, /healthz
    ├── config/               # env, db, session, menu, ...
    ├── constants/            # Hằng số: vai trò, quyền, trạng thái, ...
    ├── routes/               # web/ (giao diện) và api/
    ├── controllers/          # Xử lý request/response
    ├── services/             # Nghiệp vụ (booking, payment, mail, report, ...)
    │   └── payment/          # sepayProvider, mockProvider
    ├── models/               # Truy vấn CSDL
    ├── validators/           # Quy tắc validate đầu vào
    ├── middlewares/          # auth, permission, csrf, rateLimit, upload, shift, ...
    ├── jobs/                 # Tác vụ nền (hủy đơn quá hạn, nhả ghế)
    ├── database/
    │   ├── schema.sql        # Cấu trúc bảng
    │   ├── seed.sql          # Dữ liệu mẫu
    │   ├── import.js         # Nạp schema + seed vào DB (dùng cho DB cloud)
    │   └── seeds/            # createAdmin.js, demoOrders.js
    ├── views/                # Giao diện EJS (pages, partials, layouts, components)
    ├── utils/                # Hàm tiện ích
    └── tests/                # Bộ kiểm thử Jest
```

Mô hình tổ chức: **Route → Controller → Service → Model**.

## Yêu cầu hệ thống

- [Node.js](https://nodejs.org/) 18 trở lên (image Docker dùng Node 20)
- [Docker](https://www.docker.com/) và Docker Compose (để chạy MySQL, hoặc để chạy cả ứng dụng), hoặc MySQL 8 cài sẵn
- (Tùy chọn) Tài khoản Gmail có App Password hoặc tài khoản Mailjet để gửi email
- (Tùy chọn) Tài khoản SePay để dùng thanh toán Sandbox

## Chạy dự án ở máy cá nhân

**1. Cài thư viện**

```bash
npm install
```

**2. Tạo file `.env`**

```bash
cp .env.example .env
```

Sinh chuỗi ngẫu nhiên cho `SESSION_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Điền `DB_PASSWORD` và `SESSION_SECRET` (hai biến bắt buộc). Xem thêm [Biến môi trường](#biến-môi-trường).

**3. Khởi động MySQL bằng Docker**

```bash
npm run db:up
```

Lần chạy đầu, Docker tự nạp `schema.sql` và `seed.sql`. Adminer (quản lý DB qua web) chạy tại http://localhost:8080.

**4. Chạy ứng dụng**

```bash
npm run dev      # chế độ phát triển (nodemon)
# hoặc
npm start        # chạy thường
```

Truy cập: http://localhost:3000

> **Lưu ý:** `schema.sql` có lệnh `DROP DATABASE IF EXISTS gocinema`. Chạy lại file này trên DB đang dùng sẽ **xóa toàn bộ dữ liệu**.

## Chạy bằng Docker

Image chỉ chứa ứng dụng Node.js. Database chạy riêng (MySQL từ `docker-compose.yml` hoặc DB cloud).

```bash
npm run db:up                    # bật MySQL cục bộ
docker build -t gocinema .
docker run --rm -p 3000:3000 --env-file .env \
  -e NODE_ENV=development \
  -e DB_HOST=host.docker.internal \
  -e DB_SSL=false \
  --add-host=host.docker.internal:host-gateway \
  gocinema
```

Ghi chú:
- Trong file `.env` dùng cho `--env-file`, **không bọc giá trị trong dấu ngoặc kép** vì Docker giữ nguyên dấu `"`.
- `NODE_ENV=development` để chạy thử qua `http://localhost`. Ở `production`, cookie phiên yêu cầu HTTPS.
- `host.docker.internal` giúp container truy cập MySQL đang chạy trên máy (cổng 3307). Cờ `--add-host` chỉ cần trên Linux.
- Trên PowerShell, viết lệnh trên một dòng (không dùng dấu `\`).

## Biến môi trường

| Biến | Mô tả | Mặc định |
|---|---|---|
| `NODE_ENV` | Môi trường chạy (`development` / `production`) | `development` |
| `PORT` | Cổng ứng dụng | `3000` |
| `SESSION_SECRET` | Khóa ký session **(bắt buộc)** | — |
| `APP_URL` | URL gốc của ứng dụng, không có dấu `/` ở cuối. Dùng để tạo link trong email và địa chỉ quay về của SePay | `http://localhost:3000` |
| `DB_HOST` | Máy chủ MySQL | `localhost` |
| `DB_PORT` | Cổng MySQL (Docker map 3307, TiDB Cloud dùng 4000) | `3307` |
| `DB_USER` | Người dùng MySQL | `root` |
| `DB_PASSWORD` | Mật khẩu MySQL **(bắt buộc)** | — |
| `DB_NAME` | Tên CSDL (file SQL viết cứng `gocinema`) | `gocinema` |
| `DB_SSL` | Bật TLS khi kết nối DB (`true` với DB cloud như TiDB Cloud) | `false` |
| `SEAT_HOLD_MINUTES` | Số phút giữ ghế | `8` |
| `PAYMENT_PROVIDER` | `mock` hoặc `sepay` | `mock` |
| `SEPAY_MERCHANT_ID` | MERCHANT ID của SePay (bắt buộc khi dùng `sepay`) | — |
| `SEPAY_SECRET_KEY` | SECRET KEY của SePay (bắt buộc khi dùng `sepay`) | — |
| `SEPAY_CHECKOUT_URL` | URL khởi tạo thanh toán | `https://pay-sandbox.sepay.vn/v1/checkout/init` |
| `SEPAY_API_BASE` | URL API SePay | `https://pgapi-sandbox.sepay.vn` |
| `SEPAY_RETURN_BASE` | Địa chỉ SePay đưa khách về sau thanh toán | `<APP_URL>/booking/payment/sepay` |
| `MAIL_HOST` / `MAIL_PORT` / `MAIL_SECURE` | Cấu hình SMTP. Gmail: `smtp.gmail.com` / `465` / `true`. Mailjet: `in-v3.mailjet.com` / `2525` / `false` | `smtp.gmail.com` /`465` / `true` |
| `MAIL_USER` / `MAIL_PASS` | Tài khoản SMTP: Gmail dùng App Password; Mailjet dùng API Key và Secret Key | — |
| `MAIL_FROM` | Tên và địa chỉ người gửi, ví dụ `GoCinema <email@example.com>` | — |
Ứng dụng báo lỗi ngay khi khởi động nếu thiếu biến bắt buộc.

## Tài khoản dùng thử

Mật khẩu chung cho tất cả tài khoản mẫu: **`Demo12345`**

| Vai trò | Email |
|---|---|
| Quản trị viên | `admin@gocinema.vn` |
| Nhân viên | `staff1@gocinema.vn` đến `staff18@gocinema.vn` (`staff4` đang bị khóa) |
| Khách hàng | `an.nguyen@example.com` và 7 khách khác (`khoa.bui@example.com` đang bị khóa) |

Dữ liệu mẫu gồm:
- **18 rạp** trên cả nước (17 rạp hoạt động, `GoCinema Đà Nẵng` đang tạm ngưng) với 58 phòng chiếu; mỗi phòng 75 ghế gồm Standard, VIP và Couple.
- **29 phim**: 14 đang chiếu, 7 sắp chiếu, 8 đã kết thúc, thuộc 8 thể loại.
- **Lịch chiếu 14 ngày** kể từ thời điểm nạp dữ liệu (5 suất mỗi ngày cho mỗi phòng đang hoạt động).
- Bảng giá vé theo loại ghế, định dạng (2D, 3D, IMAX), loại ngày và khung giờ; 12 món đồ ăn và combo.
- Các mã khuyến mãi đang dùng được: `WELCOME10`, `GIAM20K`, `COMBO15`.
- Vài đơn hàng mẫu (đã thanh toán, chờ thanh toán, đã hủy, đã soát vé) và các ca làm việc của nhân viên.

> Lịch chiếu được sinh theo ngày nạp dữ liệu, nên cần nạp lại seed khi lịch hết hạn.

Tạo thêm tài khoản admin:

```bash
npm run seed:admin -- '<email>' '<mật_khẩu>'
```

## Các lệnh npm

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Chạy app với nodemon |
| `npm start` | Chạy app bằng Node |
| `npm run db:up` | Bật MySQL và Adminer (Docker) |
| `npm run db:down` | Tắt MySQL và Adminer |
| `npm run db:reset` | Xóa sạch DB, nạp lại `schema.sql` + `seed.sql` |
| `npm run db:import` | Nạp schema + dữ liệu mẫu vào DB trong `.env` (dùng cho DB cloud). Từ chối chạy nếu DB đã tồn tại, thêm `-- --force` để xóa và nạp lại |
| `npm run seed:admin -- <email> '<mật_khẩu>'` | Tạo tài khoản ADMIN |
| `npm run seed:demo` | Sinh ~60 ngày đơn hàng mẫu cho trang Thống kê (`-- --days=120` đổi số ngày, `-- --clear` xóa dữ liệu mẫu) |
| `npm test` | Chạy test (Jest + Supertest) |

## Cơ sở dữ liệu

MySQL 8 (hoặc TiDB tương thích MySQL), charset `utf8mb4`, múi giờ `+07:00`. Mỗi kết nối của ứng dụng tự đặt `time_zone = '+07:00'`, vì code so sánh giờ chiếu và hạn giữ ghế bằng `NOW()` phía MySQL.

| Nhóm | Bảng |
|---|---|
| Tài khoản & phân quyền | `roles`, `permissions`, `role_permissions`, `accounts`, `customers`, `staff`, `password_reset_tokens` |
| Danh mục phim | `movies`, `genres`, `movie_genres` |
| Rạp & phòng | `cinemas`, `rooms`, `room_layouts`, `seat_types`, `seats` |
| Suất chiếu & giá | `showtimes`, `showtime_seats`, `ticket_prices` |
| Bán hàng | `orders`, `tickets`, `order_food_items`, `payments`, `food_items`, `promotions` |
| Vận hành | `work_shifts` |

Bảng `sessions` được `express-mysql-session` tự tạo khi chạy.

## Phân quyền

Hệ thống có 3 vai trò (`ADMIN`, `STAFF`, `CUSTOMER`) và quyền chi tiết lưu trong CSDL, admin có thể chỉnh tại trang **Phân quyền**.

| Quyền | Chức năng |
|---|---|
| `MANAGE_MOVIES` | Quản lý phim, thể loại |
| `MANAGE_CINEMAS` | Quản lý rạp, phòng, ghế |
| `MANAGE_SHOWTIMES` | Quản lý suất chiếu |
| `MANAGE_PRICES` | Quản lý giá vé |
| `MANAGE_FOODS` | Quản lý đồ ăn |
| `MANAGE_PROMOTIONS` | Quản lý khuyến mãi |
| `MANAGE_ACCOUNTS` | Quản lý tài khoản |
| `MANAGE_PERMISSIONS` | Phân quyền |
| `VIEW_REPORTS` | Xem thống kê |
| `VIEW_ORDERS` / `MANAGE_ORDERS` | Xem / hủy đơn hàng |
| `VIEW_SHOWTIMES` | Xem lịch chiếu và ghế (nhân viên) |
| `SELL_TICKETS` | Bán vé tại quầy |
| `CHECKIN_TICKETS` | Soát vé |
| `HANDLE_TICKETS` | Xử lý vé |
| `MANAGE_SHIFTS` | Mở / đóng ca làm việc |

Mặc định, `ADMIN` có toàn bộ quyền; `STAFF` có `VIEW_SHOWTIMES`, `SELL_TICKETS`, `CHECKIN_TICKETS`, `HANDLE_TICKETS`, `MANAGE_SHIFTS`.

## Luồng đặt vé và thanh toán

1. Khách chọn rạp, phim, suất chiếu và ghế (tối đa **8 ghế/đơn**). Ghế được **giữ** trong `SEAT_HOLD_MINUTES` phút.
2. Chọn đồ ăn (không bắt buộc) và áp mã khuyến mãi.
3. Hệ thống tạo đơn `PENDING` và chuyển sang thanh toán.
4. Thanh toán thành công → đơn `PAID`, ghế chuyển sang `SOLD`, vé QR được gửi qua email.
5. Quá hạn thanh toán → job nền chuyển đơn sang `EXPIRED` và nhả ghế.

Trạng thái đơn: `PENDING`, `PAID`, `CANCELLED`, `EXPIRED`. Kênh bán: `ONLINE` hoặc `COUNTER`.

### Nhà cung cấp thanh toán

Nằm trong `src/services/payment/`:

- **`mockProvider`**: giả lập thanh toán luôn thành công, dùng khi phát triển.
- **`sepayProvider`**: tích hợp cổng SePay, mặc định trỏ tới môi trường **Sandbox**.

Luồng với SePay:
1. Ứng dụng hiển thị trang trung gian chứa form ẩn đã ký chữ ký (HMAC-SHA256), tự gửi sang trang thanh toán của SePay.
2. Sau khi thanh toán, SePay đưa khách về `<APP_URL>/booking/payment/sepay/<mã đơn>/(success|error|cancel)`.
3. Ứng dụng **không tin vào URL**, mà gọi API SePay để hỏi trạng thái thật của đơn rồi mới cập nhật.

Để dùng SePay Sandbox: đăng ký tại [my.sepay.vn](https://my.sepay.vn/register), kích hoạt Cổng thanh toán để nhận MERCHANT ID và SECRET KEY của Sandbox, rồi đặt `PAYMENT_PROVIDER=sepay` cùng hai biến `SEPAY_MERCHANT_ID`, `SEPAY_SECRET_KEY`. Hiện dự án **chưa xử lý IPN**, nên nếu khách thanh toán xong mà không quay về website, đơn sẽ không tự cập nhật.

## Deploy miễn phí / mục đích học tập

Cấu hình tham khảo cho dự án học tập, toàn bộ dùng gói miễn phí:

| Thành phần | Dịch vụ |
|---|---|
| Web app | [Render](https://render.com) (Free web service, chạy bằng `Dockerfile`) |
| Database | [TiDB Cloud](https://tidbcloud.com) Starter (tương thích MySQL) |
| Email | [Mailjet](https://www.mailjet.com) qua SMTP cổng 2525 |
| Thanh toán | SePay Sandbox |

**Các bước chính**

1. Đẩy code lên GitHub (không commit file `.env`).
2. **Tạo database**: tạo cluster TiDB Cloud Starter, lấy `host`, `port`, `user`, `password`. Đặt các biến này (cùng `DB_SSL=true`) trong phiên terminal rồi chạy một lần:

   ```bash
   npm run db:import
   ```

3. **Email**: tạo tài khoản Mailjet, xác minh một địa chỉ email gửi (Account Settings → Senders & Domains) và lấy API Key, Secret Key (Account Settings → REST API → SMTP and Send API Settings).
4. **Render**: chọn *New → Blueprint*, trỏ tới repo (Render đọc `render.yaml`), rồi điền các biến: `APP_URL`, `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `MAIL_USER` (API Key), `MAIL_PASS` (Secret Key), `MAIL_FROM`. Sau khi có URL thật, sửa `APP_URL` cho đúng.Sau khi có URL thật, sửa `APP_URL` cho đúng.
5. **Kiểm tra**: mở `<APP_URL>/healthz` phải thấy `ok`, đăng nhập admin rồi **đổi mật khẩu ngay**.
6. **Thanh toán SePay Sandbox** (tùy chọn): thêm `PAYMENT_PROVIDER=sepay`, `SEPAY_MERCHANT_ID`, `SEPAY_SECRET_KEY` vào biến môi trường của Render.

**Lưu ý về gói miễn phí**

- **Chọn region Render cùng khu vực với database** (ví dụ cùng Singapore) để tránh độ trễ.
- **Tên miền `onrender.com` không đổi được sau khi tạo**. Hãy đặt tên dịch vụ riêng (ví dụ `gocinema-<tên-bạn>`) ngay từ đầu để tránh hậu tố ngẫu nhiên.
- **App tự ngủ** sau 15 phút không có truy cập. Có thể dùng dịch vụ ping gọi `/healthz` định kỳ để giữ app thức.
- **Job nền** chỉ chạy khi app đang thức.
- **Ảnh do admin tải lên** (poster, đồ ăn) nằm trên ổ đĩa tạm nên mất khi deploy lại. Ảnh mẫu trong repo thì không bị ảnh hưởng.
- **Gửi email**: Render chặn các cổng SMTP 25, 465, 587 của gói miễn phí nên không dùng được cấu hình Gmail mặc định. Dự án dùng Mailjet qua cổng 2525 (không bị chặn).
- **Địa chỉ gửi `@gmail.com`**: thư gửi qua Mailjet từ địa chỉ Gmail có thể rơi vào thư rác hoặc bị từ chối. Nên xác minh một địa chỉ gửi khác nếu gặp tình trạng này.

## Bảo mật

- Mật khẩu băm bằng bcrypt.
- Session lưu trong MySQL, cookie `httpOnly`, `sameSite=lax`, `secure` ở môi trường production.
- CSRF token cho các form và thao tác thay đổi dữ liệu.
- `helmet` với Content-Security-Policy.
- Giới hạn tần suất request cho đăng nhập/đăng ký, gửi email, nhập OTP và giữ/nhả ghế.
- Kiểm tra quyền theo vai trò và theo từng quyền chi tiết ở mỗi route quản trị.
- Validate đầu vào bằng `express-validator`.
- Kết quả thanh toán SePay luôn được xác nhận lại qua API, không tin tham số trên URL.
- Container chạy bằng user `node`, không chạy bằng root.

## Kiểm thử

```bash
npm test
```

- Test chạy trên CSDL riêng **`gocinema_test`**, được tự tạo lại từ `schema.sql` + `seed.sql` trước khi chạy. Bộ test từ chối chạy nếu `DB_NAME` khác `gocinema_test`.
- Cần MySQL đang chạy (`npm run db:up`).
- Phạm vi: xác thực, CSRF, rate limit, đặt vé, thanh toán, đơn hàng, khuyến mãi, giá vé, sơ đồ ghế, rạp, ca làm việc, soát vé, xử lý vé, phân quyền, báo cáo và quản lý tài khoản.

## Quy ước commit

| Tiền tố | Ý nghĩa |
|---|---|
| `chore:` | Cấu hình, việc lặt vặt |
| `feat:` | Thêm tính năng |
| `fix:` | Sửa lỗi |
| `docs:` | Tài liệu |

## Giấy phép

ISC