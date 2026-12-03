# Báo cáo Kiểm thử & Nghiệm thu — EXAMHUB

Báo cáo tổng hợp kết quả kiểm thử thực tế sau lần chỉnh sửa cuối cùng trên bản build production của hệ thống **EXAMHUB** (`Next.js 15.5.29`, `Node.js v24.19.0`, SQLite local `node:sqlite`).

---

## 1. Kiểm thử Biên dịch & Production Build

| Hạng mục | Lệnh chạy | Kết quả thực tế |
|---|---|---|
| TypeScript Strict Check | `npx tsc --noEmit` | **PASS** (Exit code `0`, 0 lỗi) |
| Production Next.js Build | `npm run build` | **PASS** (Exit code `0`, 37/37 static tasks & toàn bộ API/Dynamic routes build thành công) |
| Seed & Excel Templates | `npm run db:seed` & `npm run templates:generate` | **PASS** (Khởi tạo 7 môn học, 48 câu hỏi mẫu, 9 đề thi, 1 Admin, 2 Học sinh, 2 tệp `.xlsx` trong `templates/`) |

---

## 2. Kiểm thử Đơn vị, Tích hợp HTTP, Bảo mật & Phòng thi (`npm run test:verify`)

Chạy trực tiếp [scripts/verify-all.ts](../scripts/verify-all.ts) đối chiếu với server production (`npx next start -p 3000 -H 127.0.0.1`):

### 2.1 Kiểm thử Đơn vị (Unit Tests)
- **Bộ chấm điểm (`gradeSession`) cho cả 7 dạng câu hỏi:** **PASS**
  - Trắc nghiệm 1 đáp án (`SINGLE_CHOICE`): chấm chính xác 1.0/1.0.
  - Trắc nghiệm nhiều đáp án (`MULTIPLE_CHOICE` — chế độ `PARTIAL`): chấm đúng 1/2 đáp án → 0.5/1.0.
  - Đúng / Sai nhiều ý (`TRUE_FALSE` — thang chuẩn THPT 2025 `VIETNAM_STANDARD`): đúng 3/4 ý → 50% điểm (0.5/1.0).
  - Trả lời ngắn (`SHORT_ANSWER` — số thực có sai số `±0.02` và dấu phẩy thập phân tiếng Việt `3,15`): khớp `3.14` → 1.0/1.0.
  - Điền khuyết (`FILL_IN_BLANK` — chuẩn hóa khoảng trắng & chữ hoa/thường): đúng 1/2 ô → 0.5/1.0.
  - Ghép đôi (`MATCHING`): đúng 1/2 cặp → 0.5/1.0.
  - Tự luận (`ESSAY`): không tự kết luận đúng/sai, chuyển trạng thái `PENDING_MANUAL`, cộng chính xác điểm khi ghép điểm chấm thủ công (`5.75` điểm, `GRADED`).
- **Bộ sinh đề tự động (`auto-generator.ts`):** **PASS**
  - Kiểm tra yêu cầu vượt quá ngân hàng (`100` câu): trả về `canGenerate: false`, liệt kê chính xác số câu còn thiếu theo từng mức độ, ném lỗi và tuyệt đối không sinh câu giả.
  - Sinh đề `10` câu theo phân bố 20% / 30% / 30% / 20%: trả đúng 10 câu hỏi từ DB thực.
- **Bộ phân tích nhập câu hỏi hàng loạt (`parseAndValidateQuestionRows`):** **PASS**
  - Phát hiện chính xác lỗi thiếu nội dung, sai môn học, đáp án chuẩn không hợp lệ và điểm âm.

### 2.2 Kiểm thử HTTP Tích hợp, Bảo mật & Độ ổn định Phòng thi
- **Xác thực tài khoản:** Đăng ký tài khoản mới (`POST /api/auth/register`), quên mật khẩu (`POST /api/auth/forgot-password`), đặt lại mật khẩu (`POST /api/auth/reset-password`), đăng nhập lại bằng mật khẩu mới → **PASS**.
- **Phân quyền RBAC & Chống leo thang quyền:** Học sinh gọi `GET /api/admin/dashboard`, `/api/admin/questions`, `/api/admin/students`, `/api/admin/reports/export` đều trả `403`; gửi `PATCH /api/profile` với `{ role: "ADMIN" }` trả `403` → **PASS**.
- **Mã dự thi (`POST /api/exams/verify-code`):** Mã sai trả `404`; mã đúng `EXAM2026` trả `200` chỉ gồm `{ examId, title }` (không lộ câu hỏi hay đáp án) → **PASS**.
- **Chống lộ đáp án trong Phòng thi:** Kiểm tra payload `GET /api/sessions/[sessionId]` của học sinh xác nhận **không chứa** `correctAnswer`, `correct_answer` hay `explanation` → **PASS**.
- **Chống ghi đè sai thứ tự & Khôi phục sau F5:** Gửi `clientSeq: 2` rồi gửi `clientSeq: 1` trả `ignoredStale: true`, tải lại phiên giữ nguyên đáp án của `clientSeq: 2` và trạng thái đánh dấu xem lại (`isMarked: true`) → **PASS**.
- **Chống nộp trùng (Idempotency) & Khóa bài sau nộp:** Gửi 3 request `POST /api/sessions/[sessionId]/submit` đồng thời trả về cùng một `resultId`, database chỉ tạo duy nhất 1 bản ghi `results`; mọi `PUT /answers` sau khi nộp trả `409` → **PASS**.
- **Cách ly giữa các học sinh:** Học sinh 2 truy cập phiên thi hoặc kết quả của Học sinh 1 đều bị chặn `403` → **PASS**.
- **Xử lý phiên thi hết giờ:** Phiên có `expires_at` ở quá khứ từ chối lưu đáp án mới với mã `409` → **PASS**.
- **Nghiệm thu Admin End-to-End:** Chấm bài tự luận lưu vào `manual_grade_history` và cập nhật tổng điểm; nhập hàng loạt có 1 dòng lỗi bị rollback toàn phần; xuất báo cáo Excel trả file `.xlsx` hợp lệ (`PK` ZIP header) → **PASS**.

---

## 3. Kiểm thử Trực quan & Responsive trên Trình duyệt (`1440×900` và `390×844`)

Kiểm thử tương tác thực tế qua trình duyệt Chromium đối với bản production (`http://127.0.0.1:3000`):

- **Luồng Học sinh Desktop (`1440×900`):**
  - Đăng nhập `hocsinh1@examhub.edu.vn` → Trang chủ `/` hiển thị `"Xin chào, Nguyễn Minh Anh!"`, 7 thẻ môn thi và các đề đang mở.
  - Chuyển sang `/subjects/toan-hoc`, kiểm tra bộ lọc trạng thái, vào trang xác nhận `/exams/40000000-0000-4000-8000-000000000001`, tick xác nhận quy định và bắt đầu thi.
  - Trong phòng thi `/exam/[sessionId]`: đồng hồ đếm ngược chạy thực (`44:59` → `44:58`), biểu thức KaTeX và hình đồ thị `/seed-images/math-cubic-graph.svg` hiển thị đầy đủ; chọn đáp án B, đánh dấu xem lại, chờ trạng thái `"Đã lưu"`, nhấn **F5 tải lại trang** → đáp án B, trạng thái đánh dấu và đồng hồ tiếp tục (`44:43` → `44:41`, không bị reset về `45:00`) được bảo toàn; hộp thoại xác nhận nộp bài hiển thị đúng số liệu và chuyển sang trang kết quả `/exam/[sessionId]/result` với biểu đồ Recharts và phần xem lại bài thi.
- **Luồng Quản trị Admin Desktop (`1440×900`):**
  - Đăng nhập `admin@examhub.edu.vn` → `/admin` hiển thị đủ 8 thẻ KPI thực tế và 3 biểu đồ Recharts.
  - Kiểm tra `/admin/questions` (65 phần tử `.katex` render công thức trực tiếp trong bảng, modal xem trước hoạt động), `/admin/exams/create` (kiểm tra tự động sinh đề từ ngân hàng câu hỏi), `/admin/grading`, `/admin/events` (panel giám sát phòng thi trực tiếp, nhật ký sự kiện và cấp mã), `/admin/settings`.
- **Responsive Mobile (`390×844`):**
  - Trang chủ `/` và Cổng quản trị `/admin` (sau khi tối ưu `min-w-0` và `overflow-x-hidden`) vừa khít chiều ngang `375px` (`390px` trừ thanh cuộn dọc `15px`), không phát sinh thanh cuộn ngang, menu drawer và nút `+ Tạo đề thi` hiển thị gọn trên một dòng.
- **Console & Network:** `0` lỗi console và `0` phản hồi lỗi HTTP 4xx/5xx ngoài ý muốn.
