# Tài liệu Hướng dẫn Sử dụng cho Học sinh

## 1. Đăng nhập & Tài khoản
- Truy cập trang `/login` và đăng nhập bằng email và mật khẩu được cấp (hoặc đăng ký tài khoản tại `/register` nếu hệ thống cho phép).
- Nếu quên mật khẩu, chọn **Quên mật khẩu?** để tạo liên kết đặt lại mật khẩu mới.
- Tại mục **Hồ sơ cá nhân (`/profile`)**, bạn có thể cập nhật họ tên, lớp, khối học và đổi mật khẩu bảo mật.

## 2. Chọn môn thi & Vào phòng thi
- Trên **Trang chủ (`/`)** hoặc **Danh sách môn thi (`/subjects`)**, chọn môn học bạn muốn dự thi.
- Nếu kỳ thi yêu cầu **Mã dự thi**, nhập mã tại ô truy cập nhanh trên trang `/subjects` hoặc trực tiếp tại trang chi tiết đề thi.
- Ở trang **Chi tiết đề thi (`/exams/[id]`)**, kiểm tra kỹ thời gian làm bài, số lần thi cho phép, quy định xem lại đáp án, đánh dấu xác nhận đã đọc quy định và nhấn **Bắt đầu làm bài**.

## 3. Trong Phòng thi Trực tuyến (`/exam/[sessionId]`)
- **Đồng hồ đếm ngược:** Tính theo thời gian thực phía máy chủ. Hệ thống cảnh báo khi còn **10 phút, 5 phút và 1 phút**; khi hết giờ hệ thống tự động nộp bài.
- **Lưu đáp án tự động:** Mỗi lựa chọn hoặc câu trả lời bạn nhập đều được tự động lưu lên máy chủ (trạng thái `Đã lưu`) và sao lưu tạm trên trình duyệt.
- **Xử lý khi F5 hoặc rớt mạng:** Nếu vô tình tải lại trang, đóng tab hoặc mất kết nối tạm thời, khi mở lại phòng thi (hoặc nhấn *Tiếp tục làm bài*), thời gian còn lại và toàn bộ câu trả lời đã lưu sẽ được khôi phục nguyên vẹn.
- **Đánh dấu câu hỏi:** Nhấn nút **Đánh dấu xem lại** để gắn dấu cam trên bảng điều hướng câu hỏi.
- **Nộp bài:** Nhấn **Nộp bài thi**, kiểm tra lại bảng tóm tắt số câu đã làm / chưa làm và xác nhận nộp.

## 4. Xem Kết quả & Lịch sử thi (`/history`, `/notifications`)
- Sau khi nộp bài, kết quả trắc nghiệm được chấm ngay lập tức. Nếu đề thi có câu tự luận, bài thi sẽ hiển thị trạng thái **Chờ chấm tự luận** cho đến khi giáo viên hoàn tất chấm điểm.
- Xem lại lịch sử tất cả các bài đã thi tại `/history` và theo dõi thông báo mới tại `/notifications`.
