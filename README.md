# Vivu – Website Review Du Lịch, Ẩm Thực & Nhiếp Ảnh (Full-Stack Next.js)

Nền tảng tạp chí cộng đồng chuyên về **địa điểm ăn uống ngon** và **điểm đến du lịch thú vị** khắp các tỉnh thành Việt Nam. Toàn bộ Backend (Auth, Database, Lưu trữ ảnh, Kiểm duyệt) được xây dựng **100% bằng Next.js** — **không phụ thuộc dịch vụ trả phí bên ngoài (0đ chi phí BaaS)**.

## Kiến trúc Backend Next.js

- **Cơ sở dữ liệu**: **SQLite** nội bộ tốc độ cao (`better-sqlite3`, chế độ WAL) tự động khởi tạo tại `./data/vivu.db` kèm dữ liệu mẫu ngay lần chạy đầu tiên ([src/lib/db.ts](./src/lib/db.ts)).
- **Đăng nhập Google & Phân quyền (`client` / `admin`)**:
  - Xác thực **Google OAuth 2.0** trực tiếp qua Next.js Route Handlers (`/api/auth/google` & `/auth/callback`) — hoàn toàn miễn phí trên Google Cloud Console.
  - Phiên đăng nhập ký bằng JWT (`jose`) lưu trong `httpOnly` cookie bảo mật ([src/lib/session.ts](./src/lib/session.ts)).
  - Khi chạy local (`npm run dev`), trang `/login` có sẵn nút **Đăng nhập nhanh 1 chạm (Vào vai Client / Vào vai Admin)** để bạn test trọn vẹn luồng viết bài → tải ảnh → gửi duyệt → Admin duyệt bài ngay lập tức mà chưa cần tạo Google OAuth key.
- **Lưu trữ & Tối ưu ảnh nội bộ**:
  - Trình duyệt tự động nén và chuyển ảnh sang **WebP** (tối đa `2400px`) trước khi gửi lên `POST /api/upload`.
  - Ảnh lưu tại `./data/uploads/<userId>/` và phục vụ qua `GET /api/uploads/[...path]` với header `Cache-Control: immutable`.

## Tính năng nổi bật

1. **Màn hình viết bài chuyên nghiệp (`/write`)**:
   - Chèn ảnh **ngay lập tức** bằng 4 cách: kéo-thả trực tiếp từ máy vào vị trí con trỏ, dán từ clipboard (`⌘V` / `Ctrl+V`), nút **Chèn ảnh** (`⌘⇧I`), hoặc tải hàng loạt vào **Kho ảnh (Photo Tray)** bên phải rồi kéo vào bài.
   - Thả thêm ảnh vào một khối ảnh có sẵn để gộp thành bộ sưu tập, sắp xếp thứ tự, viết chú thích, tự lưu nháp (`⌘S`) và xem trước toàn trang.
2. **5 Bố cục ảnh phong cách Instagram**:
   - **Đơn (`single`)**, **Carousel (`carousel`)** vuốt ngang `4:5`, **Đôi (`duo`)**, **Lưới (`grid`)** `3×3`, và **Mosaic (`mosaic`)** tạp chí + **Lightbox** toàn màn hình.
3. **Luồng kiểm duyệt Admin / Client**:
   - Bất kỳ ai đăng nhập đều viết được bài review (`draft` → `pending`).
   - Admin duyệt đăng 1 chạm hoặc từ chối kèm góp ý tại `/admin` (có ngăn kéo xem trước toàn bộ bài & ảnh). Nếu tác giả sửa bài đã đăng, bài sẽ tự chuyển về `pending` để Admin duyệt lại.

---

## Hướng dẫn chạy dự án

### 1. Chạy ngay ở máy local (không cần cấu hình gì thêm)

```bash
npm install
npm run dev
```

Mở `http://localhost:3000`:
- Vào `http://localhost:3000/login` → bấm **Vào vai Client** hoặc **Vào vai Admin** để thử ngay việc viết bài, kéo-thả ảnh thật vào bài viết và duyệt bài!

### 2. Bật Đăng nhập Google thật (Miễn phí 100%)

1. Mở [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials), tạo **OAuth 2.0 Client ID** (loại *Web application*):
   - **Authorized JavaScript origins**: `http://localhost:3000`
   - **Authorized redirect URIs**: `http://localhost:3000/auth/callback`
2. Tạo file `.env.local` từ `.env.example`:

```bash
cp .env.example .env.local
```

3. Điền thông tin vào `.env.local`:

```env
AUTH_SECRET=mot-chuoi-bi-mat-ngau-nhien-dai-32-ky-tu
GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxx
ADMIN_EMAILS=email-cua-ban@gmail.com
```
