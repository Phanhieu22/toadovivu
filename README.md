# Vivu – Website Review Du Lịch, Ẩm Thực & Nhiếp Ảnh (MVP)

Nền tảng tạp chí cộng đồng chuyên về **địa điểm ăn uống ngon** và **điểm đến du lịch thú vị** khắp các tỉnh thành Việt Nam, tập trung vào trải nghiệm viết bài chèn ảnh tức thì và bố cục hình ảnh sống động chuẩn Instagram.

## Tính năng chính

1. **Đăng nhập Google & Phân quyền (`client` / `admin`)** qua Supabase Auth + Row Level Security (RLS).
2. **Luồng kiểm duyệt chặt chẽ**:
   - Bất kỳ ai đăng nhập đều có thể viết bài review địa điểm (`draft` → `pending`).
   - Chỉ `admin` mới có quyền **Duyệt & Đăng** (`published`) hoặc **Từ chối kèm góp ý** (`rejected`). Admin cũng có nút **Đăng ngay** trong trình soạn thảo.
   - Nếu tác giả chỉnh sửa một bài đã đăng, bài sẽ tự động chuyển về `pending` để Admin duyệt lại (được bảo vệ bằng Postgres trigger + RLS).
3. **Màn hình viết bài chuyên nghiệp (`/write`)**:
   - Chèn ảnh **ngay lập tức** bằng 4 cách: kéo-thả trực tiếp từ máy tính vào dòng đang viết, dán từ clipboard (`⌘V` / `Ctrl+V`), nút **Chèn ảnh** (`⌘⇧I`), hoặc kéo từ **Kho ảnh (Photo Tray)** bên phải.
   - Ảnh hiển thị preview tức thì (0ms chờ đợi), tự động nén sang **WebP** (tối đa `2400px`) trên trình duyệt và tải nền lên Supabase Storage.
   - Thả thêm ảnh vào một khối ảnh có sẵn để tự động gộp thành bộ sưu tập.
   - Thanh kiểm tra điều kiện trước khi gửi duyệt, tự động lưu nháp, đếm số từ & chế độ **Xem trước** như trang thật.
4. **5 Bố cục ảnh phong cách Instagram** (đổi trực tiếp trên từng khối ảnh chỉ với 1 cú nhấp):
   - **Đơn (`single`)**: Ảnh lớn giữ tỉ lệ gốc chuẩn Instagram (`4:5` dọc tới `1.91:1` ngang).
   - **Carousel (`carousel`)**: Khung `4:5` vuốt ngang mượt mà, có bộ đếm `1/N`, chấm chỉ mục & nút điều hướng.
   - **Đôi (`duo`)**: Hai ảnh dọc `4:5` đặt cạnh nhau đối xứng.
   - **Lưới (`grid`)**: Lưới vuông `3×3` giống trang profile Instagram.
   - **Mosaic (`mosaic`)**: Bố cục tạp chí 1 ảnh lớn `2×2` kết hợp các ảnh vệ tinh vuông.
   - Kèm **Lightbox** phóng to toàn màn hình và hỗ trợ phím mũi tên `←` / `→` / `Esc`.

---

## Hướng dẫn cài đặt & chạy dự án

### 1. Chạy thử giao diện ngay (không cần tài khoản)

```bash
npm install
npm run dev
```

Mở `http://localhost:3000`:
- Trang chủ hiển thị sẵn các bài viết mẫu minh hoạ đủ 5 bố cục ảnh Instagram.
- Truy cập `http://localhost:3000/write` để trải nghiệm ngay trình soạn thảo, kéo-thả ảnh và đổi layout trực tiếp trên trình duyệt.

### 2. Kết nối Supabase (Đăng nhập Google, Database & Lưu ảnh)

1. Tạo một project mới trên [Supabase](https://supabase.com).
2. Vào **SQL Editor**, dán toàn bộ nội dung file [`supabase/schema.sql`](./supabase/schema.sql) và bấm **Run** (tự động tạo bảng `profiles`, `posts`, trigger phân quyền/duyệt bài, RLS policies và Storage bucket `post-images`).
3. Vào **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:3000`
   - **Redirect URLs**: thêm `http://localhost:3000/auth/callback`
4. Vào **Authentication → Providers → Google**: bật Google và điền `Client ID` + `Client Secret` từ Google Cloud Console.
5. Tạo file `.env.local` từ `.env.example`:

```bash
cp .env.example .env.local
```

Điền URL và Publishable Key (hoặc Anon Key) của project Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

6. **Cấp quyền Admin**: Sau khi đăng nhập Google lần đầu trên web, chạy câu lệnh sau trong **Supabase SQL Editor** (thay bằng email của bạn):

```sql
update public.profiles
set role = 'admin'
where email = 'email-cua-ban@gmail.com';
```

Sau đó mở `/admin` (hoặc menu avatar góc phải → **Duyệt bài**) để duyệt các bài viết từ cộng đồng.
