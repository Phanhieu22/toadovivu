# Vivu – Website Review Du Lịch, Ẩm Thực & Nhiếp Ảnh (Next.js + PostgreSQL)

Nền tảng tạp chí cộng đồng chuyên về **địa điểm ăn uống ngon** và **điểm đến du lịch thú vị** khắp các tỉnh thành Việt Nam. Toàn bộ Backend được xây dựng trực tiếp bằng **Next.js + PostgreSQL** (không tốn phí BaaS).

## Kiến trúc Backend

- **Cơ sở dữ liệu**: **PostgreSQL** (`pg` Pool tại [src/lib/db.ts](./src/lib/db.ts), schema mẫu tại [sql/postgres.sql](./sql/postgres.sql)). Tự động tạo bảng `users`, `posts` (lưu nội dung bài viết ở dạng `JSONB`) và nạp bài mẫu ngay lần kết nối đầu tiên.
- **Đăng nhập Google & Phân quyền (`client` / `admin`)**:
  - Xác thực **Google OAuth 2.0** trực tiếp qua Next.js Route Handlers (`/api/auth/google` & `/auth/callback`).
  - Phiên đăng nhập ký bằng JWT (`jose`) lưu trong `httpOnly` cookie ([src/lib/session.ts](./src/lib/session.ts)).
  - Khi chạy local (`npm run dev`), trang `/login` có sẵn nút **Đăng nhập nhanh (Vào vai Client / Vào vai Admin)** để kiểm thử luồng viết bài → tải ảnh → gửi duyệt → Admin duyệt bài.
- **Lưu trữ & Tối ưu ảnh qua MinIO (Docker)**:
  - Trình duyệt tự động nén và chuyển ảnh sang **WebP** (tối đa `2400px`) trước khi tải lên `POST /api/upload`.
  - Ảnh được lưu trên **MinIO** (S3-compatible) chạy song song qua Docker ([docker-compose.yml](./docker-compose.yml), client tại [src/lib/storage.ts](./src/lib/storage.ts)) và phục vụ qua `GET /api/uploads/[...path]` (hỗ trợ streaming, `ETag` / `304 Not Modified`, kèm fallback đọc thư mục `UPLOADS_DIR` cho ảnh cũ).

---

## Hướng dẫn cấu hình & chạy dự án

### 1. Tạo database PostgreSQL & điền `.env`

1. Tạo một database rỗng tên `vivu` trong PostgreSQL của bạn (ví dụ: `CREATE DATABASE vivu;`).
2. Mở file [.env](./.env) và điền thông tin kết nối Postgres (dùng `DATABASE_URL` **hoặc** `POSTGRES_HOST` / `POSTGRES_PASSWORD` / `POSTGRES_DB`):

```env
DATABASE_URL=postgresql://postgres:mat_khau_cua_ban@localhost:5432/vivu
```

3. Khởi động **MinIO** trên Docker và chạy dự án (bảng `users` & `posts` cùng bucket `vivu-uploads` sẽ được tự động khởi tạo):

```bash
npm install
npm run storage:up
npm run dev
```

- **MinIO S3 API**: `http://localhost:9100` (dùng cổng `9100`/`9101` để chạy song song không xung đột với dịch vụ khác ở cổng `9000`)
- **MinIO Web Console**: `http://localhost:9101` (đăng nhập bằng `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` trong `.env`)
- **Chuyển ảnh cũ từ `./data/uploads` lên MinIO**: `npm run storage:migrate`
- **Dừng MinIO**: `npm run storage:down`

> **Nạp / làm mới dữ liệu bài viết mẫu:**
> - `npm run seed` — nạp bổ sung các bài viết mẫu còn thiếu vào PostgreSQL (giữ nguyên các bài bạn đã tạo).
> - `npm run seed:reset` — khôi phục lại toàn bộ 18 bài viết mẫu về trạng thái ban đầu (bao gồm bài đã đăng, chờ duyệt, bị từ chối và bản nháp).

### 2. Bật Đăng nhập Google OAuth (Miễn phí 100%)

1. Mở [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials), tạo **OAuth 2.0 Client ID** (*Web application*):
   - **Authorized JavaScript origins**: `http://localhost:3000`
   - **Authorized redirect URIs**: `http://localhost:3000/auth/callback`
2. Điền `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` và `ADMIN_EMAILS` vào file [.env](./.env).
