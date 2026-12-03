# Hướng dẫn Cấu hình Supabase PostgreSQL & Deploy Production

Tài liệu này hướng dẫn chuyển đổi EXAMHUB từ chế độ SQLite local sang **Supabase PostgreSQL + Supabase Storage** cho môi trường production.

---

## 1. Tạo dự án Supabase & Chạy SQL Migrations

1. Tạo project mới trên [Supabase Dashboard](https://supabase.com/dashboard).
2. Mở **SQL Editor** và chạy lần lượt 3 tệp migration trong thư mục `supabase/migrations/`:
   - `supabase/migrations/0001_initial_schema.sql`: Tạo toàn bộ 19 bảng dữ liệu (`profiles`, `auth_sessions`, `password_reset_tokens`, `site_settings`, `subjects`, `question_banks`, `questions`, `exams`, `exam_questions`, `exam_enrollments`, `exam_access_codes`, `exam_sessions`, `answers`, `results`, `manual_grades`, `manual_grade_history`, `exam_events`, `notifications`, `audit_logs`), các ràng buộc khóa ngoại, CHECK, UNIQUE, index và trigger `updated_at`.
   - `supabase/migrations/0002_rls_policies.sql`: Bật **Row Level Security (RLS)** cho toàn bộ bảng và thiết lập chính sách bảo mật:
     - Học sinh **không thể** truy vấn trực tiếp `questions`, `exam_questions` hay cột `correct_answer` trong khi thi.
     - Học sinh chỉ đọc/sửa câu trả lời của chính mình khi phiên thi đang `IN_PROGRESS` và chưa quá `expires_at`.
     - Học sinh không thể sửa điểm trong `results` hoặc kéo dài `expires_at` trong `exam_sessions`.
   - `supabase/migrations/0003_storage_buckets.sql`: Tạo bucket `exam-media` và policy upload dành riêng cho Admin.
3. Chạy `supabase/seed.sql` để khởi tạo cấu hình mặc định và 7 môn học.

---

## 2. Thiết lập biến môi trường

Sao chép `.env.example` thành `.env` (hoặc khai báo trên Vercel / hosting):

```env
NEXT_PUBLIC_APP_URL=https://your-domain.com
DATABASE_URL=postgresql://postgres:[YOUR-DB-PASSWORD]@db.[YOUR-PROJECT-REF].supabase.co:5432/postgres
AUTH_SECRET=thay-doi-chuoi-bi-mat-ngau-nhien-it-nhat-32-ky-tu

# Tùy chọn lưu ảnh câu hỏi & logo lên Supabase Storage:
NEXT_PUBLIC_SUPABASE_URL=https://[YOUR-PROJECT-REF].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

> **Cảnh báo bảo mật:** Tuyệt đối **KHÔNG** thêm tiền tố `NEXT_PUBLIC_` cho `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` hoặc `AUTH_SECRET`.

---

## 3. Khởi tạo dữ liệu & Chạy Production

Sau khi kết nối `DATABASE_URL` tới Supabase PostgreSQL, chạy lệnh sau một lần để seed tài khoản Admin mẫu và bộ câu hỏi/đề thi khởi tạo:

```bash
npm run db:seed
npm run build
npm run start
```
