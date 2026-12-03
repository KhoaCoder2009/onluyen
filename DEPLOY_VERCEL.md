# Đăng ExamHub lên Vercel

1. **Đẩy code lên GitHub**
   ```powershell
   git init
   git add .
   git commit -m "ExamHub"
   git branch -M main
   git remote add origin https://github.com/<user>/<repo>.git
   git push -u origin main
   ```
   `.gitignore` đã chặn `.env.local`, `data/`, `node_modules/`.
2. **Vercel** -> Add New -> Project -> chọn repo -> Framework tự nhận Next.js.
3. **Environment Variables**: nhập các biến trong `.env.production.example`.
   - `DATABASE_URL`: dùng Transaction pooler (cổng 6543).
   - `NEXT_PUBLIC_APP_URL`: URL Vercel (sau lần deploy đầu, cập nhật rồi Redeploy).
4. **Deploy**.
5. **Supabase Storage**: tạo bucket `exam-media`, đặt Public (nếu chưa có).
6. Kiểm tra: đăng nhập `admin`, thử upload logo ở Cấu hình hệ thống.

Lưu ý: Vercel không ghi được file cục bộ, nên upload bắt buộc dùng Supabase Storage.
Ứng dụng desktop cần trỏ API về tên miền Vercel nếu muốn dùng chung.
