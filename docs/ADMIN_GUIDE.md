# Tài liệu Hướng dẫn Sử dụng cho Quản trị viên (Admin)

Đăng nhập bằng tài khoản Quản trị viên để truy cập cổng quản lý tại `/admin`.

## 1. Quản lý Môn thi (`/admin/subjects`)
- Mặc định có 7 môn: Toán học, Vật lí, Hóa học, Lịch sử, Sinh học, Tin học, Tiếng Anh.
- Có thể thêm môn mới, đổi biểu tượng, mô tả, thứ tự hiển thị hoặc bật/tắt trạng thái ẩn môn.
- Hệ thống bảo vệ không cho xóa môn đã gắn với đề thi hoặc câu hỏi lịch sử.

## 2. Ngân hàng Câu hỏi & Nhập hàng loạt (`/admin/questions`)
- Hỗ trợ tạo câu hỏi với đầy đủ 7 định dạng, công thức toán KaTeX (`$...$` hoặc `$$...$$`), đoạn mã C++/Python/SQL và hình ảnh sơ đồ.
- **Nhập hàng loạt (`/admin/questions/import`):**
  1. Tải tệp mẫu (`.xlsx`, `.csv`, hoặc `.json`) ngay trên trang hoặc lấy từ thư mục `templates/`.
  2. Tải tệp lên để hệ thống kiểm tra và xem trước từng dòng.
  3. Nếu có dòng báo lỗi (thiếu nội dung, sai tên môn, thiếu đáp án chuẩn...), sửa trực tiếp ngay trên bảng xem trước và nhấn **Kiểm tra lại sau khi sửa**.
  4. Nhấn **Xác nhận nhập** — hệ thống xử lý theo giao dịch toàn phần (nếu có lỗi, toàn bộ đợt nhập sẽ hoàn tác để không tạo dữ liệu lỗi nửa vời).

## 3. Trình tạo Đề thi (`/admin/exams/create`)
Quy trình 6 bước:
1. **Thông tin đề:** Nhập tên đề, môn thi, khối lớp, loại kỳ thi và quy định phòng thi.
2. **Cấu trúc:** Thời gian làm bài (phút), tổng điểm, làm tròn và số lần được phép dự thi.
3. **Nguồn câu hỏi:**
   - **Thủ công:** Tìm chọn từng câu hỏi từ ngân hàng, sắp xếp thứ tự và đặt điểm riêng cho từng câu.
   - **Tự động:** Chọn tổng số câu, phạm vi chương và phân bố mức độ (`Nhận biết`, `Thông hiểu`, `Vận dụng`, `Vận dụng cao`). Nhấn **Kiểm tra ngân hàng câu hỏi** để xem số câu hiện có/thiếu, sau đó nhấn **Sinh danh sách câu hỏi tự động**.
4. **Cấu hình:** Trộn câu hỏi/đáp án, chính sách công bố điểm, quyền xem lại đáp án, chính sách vào muộn, chế độ truy cập (Công khai / Gán lớp / Mã dự thi) và khung giờ mở–đóng đề.
5. **Xem trước:** Kiểm tra hiển thị thực tế trước khi phát hành.
6. **Xuất bản:** Kiểm tra điều kiện hợp lệ và lưu nháp hoặc xuất bản ngay.

## 4. Quản lý Kỳ thi, Mã dự thi & Giám sát (`/admin/events`)
- Mở/đóng kỳ thi, gia hạn giờ đóng đề.
- Nhấn **Giám sát & Mã** trên từng kỳ thi để:
  - Tạo hoặc vô hiệu hóa **Mã dự thi** (có giới hạn lượt dùng).
  - Gán quyền truy cập theo **Lớp** hoặc từng **Học sinh** cho kỳ thi riêng tư.
  - Theo dõi trạng thái thí sinh theo thời gian thực (`ACTIVE`, `DISCONNECTED`, `SUBMITTED`, `EXPIRED`) và nhật ký sự kiện phòng thi.

## 5. Chấm bài Tự luận & Xuất Báo cáo (`/admin/grading`, `/admin/analytics`)
- Vào `/admin/grading` để chọn bài thi ở trạng thái `Chờ chấm`, nhập điểm từng câu tự luận, ghi nhận xét và lưu. Hệ thống tự động cộng vào tổng điểm, lưu vết lịch sử sửa điểm và gửi thông báo cho học sinh.
- Vào `/admin/analytics` để xem biểu đồ phổ điểm và tải 6 loại báo cáo định dạng Excel (`.xlsx`) hoặc `.csv`.

## 6. Tùy biến Thương hiệu (`/admin/settings`)
- Đổi tên thương hiệu, tagline, màu chủ đạo, logo và favicon mà không cần sửa code.
