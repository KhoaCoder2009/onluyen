-- EXAMHUB PostgreSQL Initial Seed Data (Subjects & Default Site Settings)

INSERT INTO public.site_settings (id, brand_name, tagline, primary_color, allow_registration, default_late_join_policy)
VALUES (
  'default',
  'EXAMHUB',
  'Nền tảng thi trực tuyến đa môn dành cho học sinh',
  '#DC2626',
  TRUE,
  'CLAMP_TO_END'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.subjects (name, slug, icon, description, sort_order, is_active) VALUES
  ('Toán học', 'toan-hoc', 'calculator', 'Đại số, Giải tích, Hình học và Xác suất thống kê theo cấu trúc kỳ thi chuẩn.', 1, TRUE),
  ('Vật lí', 'vat-li', 'atom', 'Cơ học, Dao động sóng, Điện từ, Quang học và Vật lí hạt nhân.', 2, TRUE),
  ('Hóa học', 'hoa-hoc', 'flask', 'Hóa đại cương, Vô cơ, Hữu cơ và các dạng bài tập tính toán phương trình phản ứng.', 3, TRUE),
  ('Lịch sử', 'lich-su', 'landmark', 'Lịch sử Việt Nam và Lịch sử Thế giới hiện đại qua các chuyên đề trọng tâm.', 4, TRUE),
  ('Sinh học', 'sinh-hoc', 'dna', 'Di truyền học, Tiến hóa, Sinh thái học và Sinh học tế bào.', 5, TRUE),
  ('Tin học', 'tin-hoc', 'terminal', 'Thuật toán, Cấu trúc dữ liệu, Lập trình C++/Python và Cơ sở dữ liệu.', 6, TRUE),
  ('Tiếng Anh', 'tieng-anh', 'languages', 'Ngữ âm, Từ vựng, Ngữ pháp, Đọc hiểu và Hoàn thành câu chuẩn học thuật.', 7, TRUE)
ON CONFLICT (slug) DO NOTHING;
