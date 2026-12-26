# Vivu – Website Review Du Lịch, Ẩm Thực & Nhiếp Ảnh (Next.js + PostgreSQL)

Nền tảng tạp chí cộng đồng chuyên về **địa điểm ăn uống ngon** và **điểm đến du lịch thú vị** khắp các tỉnh thành Việt Nam. Toàn bộ Backend được xây dựng trực tiếp bằng **Next.js + PostgreSQL** (không tốn phí BaaS).

## Kiến trúc Backend

- **Cơ sở dữ liệu**: **PostgreSQL** (`pg` Pool tại [src/lib/db.ts](./src/lib/db.ts), schema mẫu tại [sql/postgres.sql](./sql/postgres.sql)). Tự động tạo bảng `users`, `posts` (lưu nội dung bài viết ở dạng `JSONB`) và nạp bài mẫu ngay lần kết nối đầu tiên.
- **Đăng nhập Google & Phân quyền (`client` / `admin`)**:
  - Xác thực **Google OAuth 2.0** trực tiếp qua Next.js Route Handlers (`/api/auth/google` & `/auth/callback`).
  - Phiên đăng nhập ký bằng JWT (`jose`) lưu trong `httpOnly` cookie ([src/lib/session.ts](./src/lib/session.ts)).
  - Khi chạy local (`npm run dev`), trang `/login` có sẵn nút **Đăng nhập nhanh (Vào vai Client / Vào vai Admin)** để kiểm thử luồng viết bài → tải ảnh → gửi duyệt → Admin duyệt bài.
- **Lưu trữ, CDN & Bảo mật theo kiến trúc Hexagonal (Ports & Adapters)**:
  - Tầng **Core** (`src/core/domain`, `src/core/ports`, `src/core/use-cases`) tách biệt hoàn toàn nghiệp vụ với SDK hạ tầng, được kết nối qua **Composition Root** (`src/container/server.ts` & `src/container/media.ts`).
  - **Object Storage (`ObjectStoragePort`)**: Hỗ trợ chuyển đổi tức thì qua `.env` giữa **Cloudflare R2** (`CloudflareR2StorageAdapter` – hỗ trợ **Presigned Direct Upload** từ trình duyệt thẳng lên R2 & phân phối qua R2 Custom Domain CDN), **MinIO** (`MinioStorageAdapter` cho local Docker) và **AWS S3 / S3-compatible** (`S3CompatibleStorageAdapter`).
  - **Tối ưu ảnh Edge (`ImageOptimizerPort`)**: Hỗ trợ **Cloudflare Image Transformations** (`/cdn-cgi/image/...`) tự động co giãn kích thước ảnh theo ngữ cảnh (`card`, `gallery`, `hero`, `cover`, `original`) hoặc `Passthrough` khi chạy local.
  - **Chống Bot & Edge Context (`BotProtectionPort`, `EdgeContextPort`)**: Hỗ trợ **Cloudflare Turnstile** bảo vệ form `/feedback`, trích xuất IP chuẩn qua `CF-Connecting-IP` (Cloudflare Proxy / Cloudflare Tunnel) và tự động bỏ qua (`Noop`) khi dev local chưa điền key.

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
- **Đồng bộ toàn bộ ảnh từ MinIO + `./data/uploads` lên Cloudflare R2**: `npm run storage:migrate:r2` (hoặc `npm run storage:migrate:r2:rewrite-db` để cập nhật luôn URL trong PostgreSQL sang `R2_PUBLIC_URL`)
- **Dừng MinIO**: `npm run storage:down`

### 3. Chuyển sang Hệ sinh thái Cloudflare (Phương án Hybrid: R2 + CDN + Turnstile + Tunnel)

1. **Cloudflare R2 + Custom Domain CDN**:
   - Tạo bucket `vivu-uploads` trong **Cloudflare Dashboard → R2 Object Storage**, gắn Custom Domain (ví dụ `cdn.vivu.vn`).
   - Cấu hình **CORS Policy** cho bucket R2 để trình duyệt tải ảnh trực tiếp qua Presigned URL:
     ```json
     [
       {
         "AllowedOrigins": ["http://localhost:3000", "https://vivu.vn"],
         "AllowedMethods": ["PUT", "GET", "HEAD"],
         "AllowedHeaders": ["Content-Type", "Cache-Control"],
         "ExposeHeaders": ["ETag"],
         "MaxAgeSeconds": 3600
       }
     ]
     ```
   - Tạo **R2 API Token** (quyền *Object Read & Write* cho bucket `vivu-uploads`) và điền `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_URL`, `NEXT_PUBLIC_R2_PUBLIC_URL` vào `.env`.
2. **Cloudflare Turnstile (Chống spam góp ý)**:
   - Tạo widget trong **Cloudflare Dashboard → Turnstile**, điền `TURNSTILE_SITE_KEY` và `TURNSTILE_SECRET_KEY` vào `.env`.
3. **Cloudflare Tunnel (`cloudflared`)**:
   - Trên VPS chạy Next.js, kết nối qua `cloudflared tunnel` trỏ vào `http://localhost:3000` để ẩn hoàn toàn IP máy chủ gốc mà không cần mở cổng 80/443.

> **Nạp / làm mới dữ liệu bài viết mẫu:**
> - `npm run seed` — nạp bổ sung các bài viết mẫu còn thiếu vào PostgreSQL (giữ nguyên các bài bạn đã tạo).
> - `npm run seed:reset` — khôi phục lại toàn bộ 18 bài viết mẫu về trạng thái ban đầu (bao gồm bài đã đăng, chờ duyệt, bị từ chối và bản nháp).

### 2. Bật Đăng nhập Google OAuth (Miễn phí 100%)

1. Mở [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials), tạo **OAuth 2.0 Client ID** (*Web application*):
   - **Authorized JavaScript origins**: `http://localhost:3000`
   - **Authorized redirect URIs**: `http://localhost:3000/auth/callback`
2. Điền `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` và `ADMIN_EMAILS` vào file [.env](./.env).
