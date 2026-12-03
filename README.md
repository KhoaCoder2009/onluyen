# EXAMHUB — Nền tảng Thi Trực Tuyến Đa Môn

EXAMHUB là hệ thống tổ chức, quản lý và thực hiện kỳ thi trực tuyến đa môn dành cho học sinh phổ thông, hỗ trợ 7 môn học (**Toán học, Vật lí, Hóa học, Lịch sử, Sinh học, Tin học, Tiếng Anh**), 7 định dạng câu hỏi, trình hiển thị công thức toán/lý/hóa (**KaTeX**), tô sáng mã nguồn (**highlight.js**), hai chế độ tạo đề (**Thủ công & Tự động**), phòng thi chống mất dữ liệu với đồng hồ chuẩn máy chủ, chấm điểm tự động & chấm tự luận thủ công, và hệ thống báo cáo Excel/CSV.

> **Lưu ý phạm vi sản phẩm:** EXAMHUB tập trung hoàn toàn vào quy trình **tổ chức, quản lý và làm bài thi trực tuyến**, không bao gồm chức năng học tập (bài giảng, video, flashcard hay khóa học).

---

## 1. Kiến trúc kỹ thuật & Công nghệ

- **Frontend / Full-stack Framework:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4.
- **Hiển thị công thức & Mã nguồn:** `katex`, `highlight.js`.
- **Biểu đồ & Xuất/Nhập Excel:** `recharts`, `xlsx` (SheetJS).
- **Bảo mật & Xác thực:** `bcryptjs` (hash mật khẩu), phiên đăng nhập lưu DB kèm cookie `HttpOnly` (`sameSite: lax`), kiểm soát phân quyền ở Server & PostgreSQL Row Level Security (RLS), rate limit & khóa tạm thời khi đăng nhập sai liên tiếp.
- **Database Dual-Mode:**
  - **Local Zero-Config (Mặc định khi `DATABASE_URL` để trống):** Sử dụng SQLite tích hợp sẵn trong Node.js 24 (`node:sqlite`, lưu tại `data/examhub.db`, bật `WAL` và `foreign_keys = ON`).
  - **Production PostgreSQL / Supabase (Khi cấu hình `DATABASE_URL`):** Sử dụng `pg` Pool kết nối trực tiếp tới PostgreSQL/Supabase kèm các file migration SQL & RLS trong `supabase/migrations/`.

---

## 2. Cấu trúc thư mục chính

```text
examhub/
├── public/
│   └── seed-images/          # Hình vẽ SVG mẫu (Đồ thị hàm số, Mạch điện RLC)
├── scripts/
│   ├── generate-templates.ts # Sinh tệp Excel mẫu nhập câu hỏi & học sinh
│   └── verify-all.ts         # Bộ kiểm thử đơn vị, API tích hợp & bảo mật
├── supabase/
│   ├── migrations/
│   │   ├── 0001_initial_schema.sql
│   │   ├── 0002_rls_policies.sql
│   │   └── 0003_storage_buckets.sql
│   └── seed.sql
├── templates/                # Tệp Excel mẫu sẵn sàng tải về
├── src/
│   ├── app/
│   │   ├── api/              # API Routes cho Auth, Student, Sessions, Admin
│   │   ├── admin/            # 16 trang quản trị Admin
│   │   ├── exam/[sessionId]/ # Phòng thi trực tuyến & Trang kết quả
│   │   ├── exams/[id]/       # Chi tiết đề thi & Xác nhận vào thi
│   │   ├── subjects/         # Danh sách 7 môn thi & lọc đề theo môn
│   │   └── (auth, history, notifications, profile, page.tsx)
│   ├── components/           # UI Kit, BrandLogo, RichContent, QuestionInput, AdminShell
│   ├── hooks/                # useExamRoom (autosave, đồng bộ timer, retry queue)
│   └── lib/                  # DB adapter, Auth, Sanitizer, Grading Engine, Auto-Generator
└── docs/                     # Hướng dẫn Supabase, Admin, Học sinh & Báo cáo kiểm thử
```

---

## 3. Hướng dẫn chạy Local (Zero-Config)

1. **Cài đặt thư viện:**
   ```bash
   npm install --legacy-peer-deps
   ```
2. **Tạo dữ liệu mẫu (7 môn, 48 câu hỏi, 9 đề thi, tài khoản Admin & Học sinh):**
   ```bash
   npm run db:seed
   ```
3. **Chạy môi trường phát triển hoặc bản Production:**
   ```bash
   npm run dev
   # Hoặc build & chạy production:
   npm run build
   npm run start
   ```
4. Truy cập `http://localhost:3000`.

### Tài khoản thử nghiệm (sau khi chạy `npm run db:seed`)

| Vai trò | Email | Mật khẩu | Ghi chú |
|---|---|---|---|
| **ADMIN** | `admin@examhub.edu.vn` | `Admin@123456` | Toàn quyền quản trị `/admin` |
| **STUDENT 1** | `hocsinh1@examhub.edu.vn` | `Student@123456` | Nguyễn Minh Anh — Lớp `12A1` (`HS2026001`) |
| **STUDENT 2** | `hocsinh2@examhub.edu.vn` | `Student@123456` | Trần Quốc Bảo — Lớp `12A2` (`HS2026002`) |

- Mã dự thi thử nghiệm cho đề thi bảo mật: `EXAM2026`.

---

## 4. Biến môi trường & Hướng dẫn Deploy

Xem chi tiết trong [.env.example](.env.example) và [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md).

- **Build production:** `npx tsc --noEmit && npm run build`
- **Deploy khuyến nghị:** Vercel / Node.js server (với `DATABASE_URL` trỏ tới Supabase PostgreSQL, `AUTH_SECRET` tối thiểu 32 ký tự ngẫu nhiên, và tùy chọn Supabase Storage cho ảnh tải lên).

---

## 5. Danh sách chức năng đã hoàn thành & Giới hạn phiên bản

### Đã hoàn thành
- 7 môn thi đầy đủ (Toán học, Vật lí, Hóa học, Lịch sử, Sinh học, Tin học, Tiếng Anh).
- 7 dạng câu hỏi tương tác: Trắc nghiệm 1 đáp án, Trắc nghiệm nhiều đáp án, Đúng/Sai nhiều ý (theo thang điểm chuẩn THPT), Trả lời ngắn (số có sai số / chuẩn hóa chuỗi), Điền khuyết, Ghép đôi, Tự luận.
- Hiển thị công thức toán/lý/hóa bằng KaTeX, mã nguồn bằng highlight.js, hình ảnh phóng to.
- Tạo đề thi thủ công & tự động sinh đề (kiểm tra đủ/thiếu từng mức độ trước khi tạo, tuyệt đối không tạo câu giả).
- Nhập câu hỏi hàng loạt (XLSX, CSV, JSON) có xem trước, sửa lỗi trực tiếp và giao dịch toàn phần (rollback khi có lỗi).
- Phòng thi trực tuyến: đồng hồ đồng bộ máy chủ, cảnh báo 10p/5p/1p, tự động nộp khi hết giờ, autosave chống ghi đè sai thứ tự (`clientSeq`), khôi phục sau F5 / mất mạng, xác nhận nộp bài chống gửi trùng (`submit_idempotency_key`).
- Cổng quản trị Admin đầy đủ 16 khu vực, giám sát phòng thi trực tiếp, chấm tự luận kèm lịch sử sửa điểm, tùy chỉnh thương hiệu (tên/logo/màu chủ đạo), xuất 6 loại báo cáo Excel/CSV, RLS migrations cho PostgreSQL.

### Giới hạn có chủ đích ở phiên bản hiện tại
- **Chạy code trực tiếp của học sinh (Tin học):** Theo đúng thiết kế an toàn của hệ thống, câu hỏi lập trình Tin học hiện hỗ trợ hiển thị code có syntax highlighting, đọc hiểu mã nguồn và dự đoán kết quả (trả lời ngắn / trắc nghiệm); chưa kích hoạt trình chấm biên dịch chạy mã trực tiếp trên máy chủ ứng dụng khi chưa gắn container sandbox tách biệt.
- **Email SMTP thực tế:** Khi chưa cấu hình `SMTP_HOST`, chức năng Quên mật khẩu vẫn tạo token lưu DB có thời hạn 30 phút và trả liên kết đặt lại an toàn trong môi trường phát triển local.
