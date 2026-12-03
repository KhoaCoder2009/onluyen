import {
  ensureDbInitialized,
  execute,
  newId,
  nowIso,
  queryOne,
  toJsonParam,
} from "@/lib/db";
import { hashAccessCode, hashPassword } from "@/lib/auth/password";
import type {
  CorrectAnswer,
  DifficultyLevel,
  GradingConfig,
  MediaAttachment,
  QuestionOptions,
  QuestionType,
  SnapshotQuestion,
  CodeSnippet,
} from "@/lib/types";

interface SeedQuestionSpec {
  id: string;
  subjectSlug: string;
  grade: string;
  chapter: string;
  topic: string;
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  content: string;
  media?: MediaAttachment[];
  codeSnippet?: CodeSnippet | null;
  options: QuestionOptions;
  correctAnswer: CorrectAnswer;
  gradingConfig?: GradingConfig | null;
  explanation?: string | null;
  defaultPoints: number;
  groupKey?: string | null;
}

export async function runSeed(): Promise<void> {
  await ensureDbInitialized();
  const now = nowIso();

  // 1. Default site_settings
  await execute(
    `INSERT INTO site_settings (id, brand_name, tagline, primary_color, allow_registration, default_late_join_policy, updated_at)
     VALUES ('default', 'EXAMHUB', 'Nền tảng thi trực tuyến đa môn dành cho học sinh', '#DC2626', $1, 'CLAMP_TO_END', $2)
     ON CONFLICT (id) DO NOTHING`,
    [true, now]
  );

  // 2. Profiles (Admin + 2 Students)
  const adminId = "00000000-0000-4000-8000-000000000001";
  const student1Id = "00000000-0000-4000-8000-000000000002";
  const student2Id = "00000000-0000-4000-8000-000000000003";

  const adminPass = await hashPassword("Admin@123456");
  const studentPass = await hashPassword("Student@123456");

  const users = [
    {
      id: adminId,
      studentCode: "GV2026001",
      fullName: "Quản trị viên Hệ thống",
      email: "admin@examhub.edu.vn",
      passwordHash: adminPass,
      role: "ADMIN",
      className: null,
      grade: null,
    },
    {
      id: student1Id,
      studentCode: "HS2026001",
      fullName: "Nguyễn Minh Anh",
      email: "hocsinh1@examhub.edu.vn",
      passwordHash: studentPass,
      role: "STUDENT",
      className: "12A1",
      grade: "12",
    },
    {
      id: student2Id,
      studentCode: "HS2026002",
      fullName: "Trần Quốc Bảo",
      email: "hocsinh2@examhub.edu.vn",
      passwordHash: studentPass,
      role: "STUDENT",
      className: "12A2",
      grade: "12",
    },
  ];

  for (const u of users) {
    await execute(
      `INSERT INTO profiles
       (id, student_code, full_name, email, password_hash, role, class_name, grade, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ACTIVE', $9, $10)
       ON CONFLICT (email) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         role = EXCLUDED.role,
         status = 'ACTIVE',
         updated_at = EXCLUDED.updated_at`,
      [u.id, u.studentCode, u.fullName, u.email, u.passwordHash, u.role, u.className, u.grade, now, now]
    );
  }

  // 3. All 7 Subjects
  const subjectsData = [
    {
      id: "10000000-0000-4000-8000-000000000001",
      name: "Toán học",
      slug: "toan-hoc",
      icon: "calculator",
      description: "Đại số, Giải tích, Hình học không gian và Xác suất thống kê chuẩn cấu trúc đề thi.",
      sortOrder: 1,
    },
    {
      id: "10000000-0000-4000-8000-000000000002",
      name: "Vật lí",
      slug: "vat-li",
      icon: "atom",
      description: "Cơ học, Dao động sóng, Điện xoay chiều, Quang học và Vật lí hạt nhân.",
      sortOrder: 2,
    },
    {
      id: "10000000-0000-4000-8000-000000000003",
      name: "Hóa học",
      slug: "hoa-hoc",
      icon: "flask",
      description: "Hóa đại cương, Hóa vô cơ, Hóa hữu cơ và cân bằng phương trình phản ứng.",
      sortOrder: 3,
    },
    {
      id: "10000000-0000-4000-8000-000000000004",
      name: "Lịch sử",
      slug: "lich-su",
      icon: "landmark",
      description: "Lịch sử Việt Nam cận - hiện đại và Lịch sử Thế giới thế kỷ XX - XXI.",
      sortOrder: 4,
    },
    {
      id: "10000000-0000-4000-8000-000000000005",
      name: "Sinh học",
      slug: "sinh-hoc",
      icon: "dna",
      description: "Cơ chế di truyền, Biến dị, Tiến hóa và Sinh thái học quần thể.",
      sortOrder: 5,
    },
    {
      id: "10000000-0000-4000-8000-000000000006",
      name: "Tin học",
      slug: "tin-hoc",
      icon: "terminal",
      description: "Thuật toán, Cấu trúc dữ liệu, Lập trình C++ / Python và Cơ sở dữ liệu.",
      sortOrder: 6,
    },
    {
      id: "10000000-0000-4000-8000-000000000007",
      name: "Tiếng Anh",
      slug: "tieng-anh",
      icon: "languages",
      description: "Ngữ âm, Từ vựng, Ngữ pháp học thuật và Đọc hiểu chuẩn kỳ thi THPT.",
      sortOrder: 7,
    },
  ];

  const subjectIdBySlug = new Map<string, string>();
  const bankIdBySlug = new Map<string, string>();

  for (const s of subjectsData) {
    await execute(
      `INSERT INTO subjects (id, name, slug, icon, description, sort_order, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         icon = EXCLUDED.icon,
         description = EXCLUDED.description,
         sort_order = EXCLUDED.sort_order`,
      [s.id, s.name, s.slug, s.icon, s.description, s.sortOrder, true, now, now]
    );
    const existingSubj = await queryOne<{ id: string }>(`SELECT id FROM subjects WHERE slug = $1`, [s.slug]);
    const actualSubjId = existingSubj?.id ?? s.id;
    subjectIdBySlug.set(s.slug, actualSubjId);

    const bankId = `20000000-0000-4000-8000-00000000000${s.sortOrder}`;
    await execute(
      `INSERT INTO question_banks (id, name, subject_id, grade, description, created_by, created_at, updated_at)
       VALUES ($1, $2, $3, '12', $4, $5, $6, $7)
       ON CONFLICT (id) DO NOTHING`,
      [bankId, `Ngân hàng câu hỏi ${s.name} — Khối 12`, actualSubjId, `Bộ câu hỏi chuẩn hóa môn ${s.name}`, adminId, now, now]
    );
    bankIdBySlug.set(s.slug, bankId);
  }

  // 4. Rich Authentic Questions across 7 Subjects & All 7 Question Types
  const questions: SeedQuestionSpec[] = [
    // ================= TOÁN HỌC (18 câu: 4 NB, 5 TH, 5 VD, 4 VDC — đủ 7 dạng) =================
    {
      id: "30000000-0000-4000-8000-000000000101",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 1",
      topic: "Tính đơn điệu và cực trị",
      questionType: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      content: "Cho hàm số $y = x^3 - 3x$ có đồ thị như hình vẽ bên dưới. Giá trị cực đại của hàm số đã cho bằng bao nhiêu?",
      media: [{ url: "/seed-images/math-cubic-graph.svg", caption: "Đồ thị hàm số y = x³ - 3x", alt: "Đồ thị hàm số bậc ba" }],
      options: [
        { id: "A", label: "A", text: "$-2$" },
        { id: "B", label: "B", text: "$2$" },
        { id: "C", label: "C", text: "$-1$" },
        { id: "D", label: "D", text: "$1$" },
      ],
      correctAnswer: "B",
      explanation: "Dựa vào đồ thị, hàm số đạt cực đại tại $x = -1$ và giá trị cực đại là $y_{CĐ} = 2$.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000102",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 1",
      topic: "Đạo hàm và cực trị",
      questionType: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      content: "Hàm số $y = x^4 - 2x^2 + 3$ có bao nhiêu điểm cực trị?",
      options: [
        { id: "A", label: "A", text: "$1$" },
        { id: "B", label: "B", text: "$2$" },
        { id: "C", label: "C", text: "$3$" },
        { id: "D", label: "D", text: "$4$" },
      ],
      correctAnswer: "C",
      explanation: "$y' = 4x^3 - 4x = 4x(x^2 - 1) = 0 \\Leftrightarrow x \\in \\{-1; 0; 1\\}$. Ba nghiệm đơn nên có 3 điểm cực trị.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000103",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 2",
      topic: "Hàm số mũ và logarit",
      questionType: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      content: "Với $a$ là số thực dương tùy ý, $\\log_2(8a)$ bằng biểu thức nào sau đây?",
      options: [
        { id: "A", label: "A", text: "$3 + \\log_2 a$" },
        { id: "B", label: "B", text: "$3\\log_2 a$" },
        { id: "C", label: "C", text: "$8 + \\log_2 a$" },
        { id: "D", label: "D", text: "$2 + \\log_2 a$" },
      ],
      correctAnswer: "A",
      explanation: "$\\log_2(8a) = \\log_2 8 + \\log_2 a = 3 + \\log_2 a$.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000104",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 3",
      topic: "Nguyên hàm - Tích phân",
      questionType: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      content: "Họ nguyên hàm của hàm số $f(x) = 3x^2 + \\cos x$ là:",
      options: [
        { id: "A", label: "A", text: "$x^3 + \\sin x + C$" },
        { id: "B", label: "B", text: "$x^3 - \\sin x + C$" },
        { id: "C", label: "C", text: "$6x - \\sin x + C$" },
        { id: "D", label: "D", text: "$\\frac{x^3}{3} + \\sin x + C$" },
      ],
      correctAnswer: "A",
      explanation: "$\\int (3x^2 + \\cos x)\\,dx = x^3 + \\sin x + C$.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000105",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 1",
      topic: "Tính chất hàm số",
      questionType: "MULTIPLE_CHOICE",
      difficulty: "COMPREHENSION",
      content: "Cho hàm số $f(x) = \\frac{2x - 1}{x + 1}$. Chọn TẤT CẢ các khẳng định đúng về đồ thị hàm số $f(x)$:",
      options: [
        { id: "A", label: "A", text: "Đồ thị có tiệm cận đứng là đường thẳng $x = -1$." },
        { id: "B", label: "B", text: "Đồ thị có tiệm cận ngang là đường thẳng $y = 2$." },
        { id: "C", label: "C", text: "Hàm số nghịch biến trên từng khoảng xác định." },
        { id: "D", label: "D", text: "Đồ thị cắt trục tung tại điểm $(0; -1)$." },
      ],
      correctAnswer: ["A", "B", "D"],
      gradingConfig: { mode: "PARTIAL" },
      explanation: "Ta có $f'(x) = \\frac{3}{(x+1)^2} > 0$ nên hàm số đồng biến trên từng khoảng xác định. Các ý A, B, D đều đúng.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000106",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 3",
      topic: "Tích phân xác định",
      questionType: "SINGLE_CHOICE",
      difficulty: "COMPREHENSION",
      content: "Tính giá trị tích phân $I = \\int_0^2 (2x + 1)\\,dx$.",
      options: [
        { id: "A", label: "A", text: "$4$" },
        { id: "B", label: "B", text: "$5$" },
        { id: "C", label: "C", text: "$6$" },
        { id: "D", label: "D", text: "$8$" },
      ],
      correctAnswer: "C",
      explanation: "$I = \\left.(x^2 + x)\\right|_0^2 = (4 + 2) - 0 = 6$.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000107",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 2",
      topic: "Phương trình mũ",
      questionType: "SINGLE_CHOICE",
      difficulty: "COMPREHENSION",
      content: "Tổng tất cả các nghiệm của phương trình $2^{x^2 - 3x} = 16$ bằng:",
      options: [
        { id: "A", label: "A", text: "$-3$" },
        { id: "B", label: "B", text: "$3$" },
        { id: "C", label: "C", text: "$4$" },
        { id: "D", label: "D", text: "$-4$" },
      ],
      correctAnswer: "B",
      explanation: "$2^{x^2 - 3x} = 2^4 \\Leftrightarrow x^2 - 3x - 4 = 0$. Theo Vi-ét, tổng 2 nghiệm là $x_1 + x_2 = 3$.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000108",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 1",
      topic: "Khảo sát hàm số",
      questionType: "TRUE_FALSE",
      difficulty: "COMPREHENSION",
      content: "Cho hàm số $y = \\frac{x^2 + 2x - 3}{x - 1}$. Xét tính đúng/sai của các mệnh đề sau:",
      options: [
        { id: "a", label: "a", text: "Tập xác định của hàm số là $D = \\mathbb{R} \\setminus \\{1\\}$." },
        { id: "b", label: "b", text: "$\\lim_{x \\to 1} y = 4$." },
        { id: "c", label: "c", text: "Đồ thị hàm số có đường tiệm cận đứng là $x = 1$." },
        { id: "d", label: "d", text: "Trên khoảng $(1; +\\infty)$, hàm số luôn đồng biến." },
      ],
      correctAnswer: { a: true, b: true, c: false, d: true },
      gradingConfig: { mode: "VIETNAM_STANDARD" },
      explanation: "Vì $x^2 + 2x - 3 = (x-1)(x+3)$ nên với $x \\neq 1$, $y = x + 3$. Do đó $\\lim_{x \\to 1} y = 4$ (hữu hạn), đồ thị không có tiệm cận đứng $x = 1$.",
      defaultPoints: 1.5,
    },
    {
      id: "30000000-0000-4000-8000-000000000109",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 3",
      topic: "Giới hạn và tích phân",
      questionType: "SHORT_ANSWER",
      difficulty: "COMPREHENSION",
      content: "Biết $\\int_1^e \\frac{3}{x}\\,dx = a$. Nhập giá trị của $a$.",
      options: null,
      correctAnswer: ["3"],
      gradingConfig: { isNumeric: true, tolerance: 0.001 },
      explanation: "$\\int_1^e \\frac{3}{x}\\,dx = 3\\ln|x|\\Big|_1^e = 3(1 - 0) = 3$.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000110",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 1",
      topic: "Giá trị lớn nhất - nhỏ nhất",
      questionType: "SHORT_ANSWER",
      difficulty: "APPLICATION",
      content: "Tìm giá trị nhỏ nhất của hàm số $y = x + \\frac{4}{x}$ trên đoạn $[1; 3]$ (nhập số nguyên hoặc thập phân).",
      options: null,
      correctAnswer: ["4"],
      gradingConfig: { isNumeric: true, tolerance: 0.01 },
      explanation: "Áp dụng bất đẳng thức Cauchy cho $x > 0$: $x + \\frac{4}{x} \\ge 2\\sqrt{4} = 4$, dấu bằng tại $x = 2 \\in [1;3]$.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000111",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 2",
      topic: "Logarit ứng dụng",
      questionType: "FILL_IN_BLANK",
      difficulty: "APPLICATION",
      content: "Hoàn thành các giá trị chính xác vào ô trống: Nếu $\\log_2 x = 5$ thì $x = $ {{1}}, và $\\log_x 1024 = $ {{2}}.",
      options: { blankIds: ["1", "2"] },
      correctAnswer: { "1": ["32"], "2": ["2"] },
      gradingConfig: {
        mode: "PARTIAL",
        blanks: [
          { id: "1", acceptedAnswers: ["32"], isNumeric: true, tolerance: 0 },
          { id: "2", acceptedAnswers: ["2"], isNumeric: true, tolerance: 0 },
        ],
      },
      explanation: "$x = 2^5 = 32$. Khi đó $\\log_{32} 1024 = \\log_{2^5} 2^{10} = \\frac{10}{5} = 2$.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000112",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 3",
      topic: "Công thức nguyên hàm",
      questionType: "MATCHING",
      difficulty: "APPLICATION",
      content: "Ghép mỗi hàm số ở cột trái với một nguyên hàm tương ứng (với $C = 0$) ở cột phải:",
      options: {
        left: [
          { id: "L1", text: "$f(x) = e^{2x}$" },
          { id: "L2", text: "$f(x) = \\frac{1}{x}$ ($x > 0$)" },
          { id: "L3", text: "$f(x) = \\sin x$" },
        ],
        right: [
          { id: "R1", text: "$\\frac{1}{2}e^{2x}$" },
          { id: "R2", text: "$\\ln x$" },
          { id: "R3", text: "$-\\cos x$" },
        ],
      },
      correctAnswer: { L1: "R1", L2: "R2", L3: "R3" },
      gradingConfig: { mode: "PARTIAL" },
      explanation: "Áp dụng bảng nguyên hàm cơ bản và công thức mở rộng $\\int e^{ax}\\,dx = \\frac{1}{a}e^{ax}$.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000113",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 3",
      topic: "Diện tích hình phẳng",
      questionType: "SINGLE_CHOICE",
      difficulty: "APPLICATION",
      content: "Diện tích hình phẳng giới hạn bởi đồ thị hàm số $y = x^2$, trục hoành và hai đường thẳng $x = 0, x = 3$ bằng:",
      options: [
        { id: "A", label: "A", text: "$3$" },
        { id: "B", label: "B", text: "$9$" },
        { id: "C", label: "C", text: "$27$" },
        { id: "D", label: "D", text: "$\\frac{9}{2}$" },
      ],
      correctAnswer: "B",
      explanation: "$S = \\int_0^3 x^2\\,dx = \\left.\\frac{x^3}{3}\\right|_0^3 = 9$.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000114",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 2",
      topic: "Bất phương trình logarit",
      questionType: "SINGLE_CHOICE",
      difficulty: "APPLICATION",
      content: "Tập nghiệm của bất phương trình $\\log_{0,5}(x - 1) > -2$ là:",
      options: [
        { id: "A", label: "A", text: "$(1; 5)$" },
        { id: "B", label: "B", text: "$(5; +\\infty)$" },
        { id: "C", label: "C", text: "$(-\\infty; 5)$" },
        { id: "D", label: "D", text: "$[1; 5)$" },
      ],
      correctAnswer: "A",
      explanation: "Điều kiện $x > 1$. Vì cơ số $0,5 < 1$ nên $x - 1 < (0,5)^{-2} = 4 \\Leftrightarrow x < 5$. Vậy $x \\in (1; 5)$.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000115",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 1",
      topic: "Tương giao và tham số m",
      questionType: "SHORT_ANSWER",
      difficulty: "HIGH_APPLICATION",
      content: "Tìm giá trị của tham số $m$ để hàm số $y = \\frac{1}{3}x^3 - mx^2 + (m^2 - 4)x + 2026$ đạt cực đại tại $x = 1$.",
      options: null,
      correctAnswer: ["3"],
      gradingConfig: { isNumeric: true, tolerance: 0 },
      explanation: "$y'(1) = 1 - 2m + m^2 - 4 = 0 \\Leftrightarrow m^2 - 2m - 3 = 0 \\Leftrightarrow m = 3$ hoặc $m = -1$. Điều kiện cực đại $y''(1) = 2 - 2m < 0 \\Leftrightarrow m > 1$, suy ra $m = 3$.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000116",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 3",
      topic: "Tích phân hàm ẩn",
      questionType: "SINGLE_CHOICE",
      difficulty: "HIGH_APPLICATION",
      content: "Cho hàm số $f(x)$ liên tục trên $\\mathbb{R}$ thỏa mãn $f(x) + f(2 - x) = 2x^2 - 4x + 6$ với mọi $x \\in \\mathbb{R}$. Tính $I = \\int_0^2 f(x)\\,dx$.",
      options: [
        { id: "A", label: "A", text: "$\\frac{14}{3}$" },
        { id: "B", label: "B", text: "$\\frac{28}{3}$" },
        { id: "C", label: "C", text: "$4$" },
        { id: "D", label: "D", text: "$8$" },
      ],
      correctAnswer: "A",
      explanation: "Lấy tích phân từ 0 đến 2 hai vế: $2I = \\int_0^2 (2x^2 - 4x + 6)\\,dx = \\left.(\\frac{2x^3}{3} - 2x^2 + 6x)\\right|_0^2 = \\frac{16}{3} - 8 + 12 = \\frac{28}{3} \\Rightarrow I = \\frac{14}{3}$.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000117",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 2",
      topic: "Bài toán thực tế lãi suất",
      questionType: "SINGLE_CHOICE",
      difficulty: "HIGH_APPLICATION",
      content: "Một người gửi 100 triệu đồng vào ngân hàng với lãi suất $6\\%$/năm theo hình thức lãi kép hằng năm. Hỏi sau ít nhất bao nhiêu năm tròn người đó nhận được cả vốn lẫn lãi vượt quá 150 triệu đồng?",
      options: [
        { id: "A", label: "A", text: "6 năm" },
        { id: "B", label: "B", text: "7 năm" },
        { id: "C", label: "C", text: "8 năm" },
        { id: "D", label: "D", text: "9 năm" },
      ],
      correctAnswer: "B",
      explanation: "$100(1,06)^n > 150 \\Leftrightarrow n > \\log_{1,06}(1,5) \\approx 6,96 \\Rightarrow n = 7$ năm.",
      defaultPoints: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000118",
      subjectSlug: "toan-hoc",
      grade: "12",
      chapter: "Chương 1",
      topic: "Chứng minh và tối ưu hóa",
      questionType: "ESSAY",
      difficulty: "HIGH_APPLICATION",
      content: "Một tấm tôn hình vuông cạnh $12\\text{ cm}$. Người ta cắt bỏ ở bốn góc của tấm tôn bốn hình vuông có cạnh bằng $x\\text{ cm}$ ($0 < x < 6$) rồi gập lại thành một chiếc hộp không nắp. Hãy trình bày lời giải tìm $x$ để thể tích chiếc hộp thu được là lớn nhất.",
      options: null,
      correctAnswer: null,
      gradingConfig: {
        rubric: "Thiết lập đúng $V(x) = x(12-2x)^2$ (0.5đ); tính $V'(x)$ và tìm nghiệm $x=2$ (0.5đ); lập bảng biến thiên kết luận $V_{\\max} = 128\\text{ cm}^3$ tại $x=2$ (0.5đ).",
      },
      explanation: "Thể tích $V(x) = x(12 - 2x)^2 = 4x^3 - 48x^2 + 144x$. Có $V'(x) = 12x^2 - 96x + 144 = 0 \\Leftrightarrow x = 2 \\in (0; 6)$. Tại $x = 2$, thể tích đạt cực đại bằng $128\\text{ cm}^3$.",
      defaultPoints: 1.5,
    },

    // ================= VẬT LÍ (6 câu) =================
    {
      id: "30000000-0000-4000-8000-000000000201",
      subjectSlug: "vat-li",
      grade: "12",
      chapter: "Chương 3: Điện xoay chiều",
      topic: "Mạch RLC nối tiếp",
      questionType: "SINGLE_CHOICE",
      difficulty: "APPLICATION",
      content: "Cho mạch điện xoay chiều $RLC$ mắc nối tiếp như sơ đồ hình bên dưới với $R = 100\\,\\Omega$, $L = \\frac{2}{\\pi}\\text{ H}$, $C = \\frac{10^{-4}}{\\pi}\\text{ F}$, điện áp hai đầu mạch là $u_{AB} = 200\\sqrt{2}\\cos(100\\pi t)\\text{ (V)}$. Cường độ dòng điện hiệu dụng trong mạch bằng bao nhiêu Ampe?",
      media: [{ url: "/seed-images/physics-rlc-circuit.svg", caption: "Sơ đồ mạch điện xoay chiều R-L-C", alt: "Mạch điện xoay chiều RLC" }],
      options: [
        { id: "A", label: "A", text: "$1\\text{ A}$" },
        { id: "B", label: "B", text: "$\\sqrt{2}\\text{ A}$" },
        { id: "C", label: "C", text: "$2\\text{ A}$" },
        { id: "D", label: "D", text: "$2\\sqrt{2}\\text{ A}$" },
      ],
      correctAnswer: "B",
      explanation: "$Z_L = 100\\pi \\cdot \\frac{2}{\\pi} = 200\\,\\Omega$, $Z_C = \\frac{1}{100\\pi \\cdot \\frac{10^{-4}}{\\pi}} = 100\\,\\Omega$. Tổng trở $Z = \\sqrt{100^2 + (200-100)^2} = 100\\sqrt{2}\\,\\Omega$. Vậy $I = \\frac{U}{Z} = \\frac{200}{100\\sqrt{2}} = \\sqrt{2}\\text{ A}$.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000202",
      subjectSlug: "vat-li",
      grade: "12",
      chapter: "Chương 1: Dao động cơ",
      topic: "Dao động điều hòa",
      questionType: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      content: "Một vật dao động điều hòa theo phương trình $x = A\\cos(\\omega t + \\varphi)$ ($A > 0, \\omega > 0$). Đại lượng $\\omega$ được gọi là:",
      options: [
        { id: "A", label: "A", text: "Biên độ dao động" },
        { id: "B", label: "B", text: "Pha ban đầu" },
        { id: "C", label: "C", text: "Tần số góc" },
        { id: "D", label: "D", text: "Chu kì dao động" },
      ],
      correctAnswer: "C",
      explanation: "$\\omega$ là tần số góc của dao động điều hòa, đơn vị rad/s.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000203",
      subjectSlug: "vat-li",
      grade: "12",
      chapter: "Chương 2: Sóng cơ",
      topic: "Bước sóng và vận tốc truyền sóng",
      questionType: "SHORT_ANSWER",
      difficulty: "COMPREHENSION",
      content: "Một sóng cơ có tần số $f = 50\\text{ Hz}$ truyền trong một môi trường với tốc độ $v = 150\\text{ m/s}$. Bước sóng $\\lambda$ tính theo đơn vị mét là bao nhiêu?",
      options: null,
      correctAnswer: ["3"],
      gradingConfig: { isNumeric: true, tolerance: 0.01 },
      explanation: "$\\lambda = \\frac{v}{f} = \\frac{150}{50} = 3\\text{ m}$.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000204",
      subjectSlug: "vat-li",
      grade: "12",
      chapter: "Chương 1: Dao động cơ",
      topic: "Năng lượng dao động",
      questionType: "TRUE_FALSE",
      difficulty: "COMPREHENSION",
      content: "Xét một con lắc lò xo nằm ngang dao động điều hòa không ma sát với phương trình $x = 5\\cos(10t)\\text{ (cm)}$, khối lượng vật nặng $m = 100\\text{ g}$:",
      options: [
        { id: "a", label: "a", text: "Chu kì dao động là $T = \\frac{\\pi}{5}\\text{ s}$." },
        { id: "b", label: "b", text: "Độ cứng của lò xo là $k = 10\\text{ N/m}$." },
        { id: "c", label: "c", text: "Vận tốc cực đại của vật là $50\\text{ m/s}$." },
        { id: "d", label: "d", text: "Cơ năng của con lắc bằng $12,5\\text{ mJ}$." },
      ],
      correctAnswer: { a: true, b: true, c: false, d: true },
      gradingConfig: { mode: "VIETNAM_STANDARD" },
      explanation: "$v_{\\max} = \\omega A = 10 \\cdot 5 = 50\\text{ cm/s} = 0,5\\text{ m/s}$, không phải $50\\text{ m/s}$.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000205",
      subjectSlug: "vat-li",
      grade: "12",
      chapter: "Chương 5: Sóng ánh sáng",
      topic: "Giao thoa khe Y-âng",
      questionType: "SINGLE_CHOICE",
      difficulty: "APPLICATION",
      content: "Trong thí nghiệm Y-âng về giao thoa ánh sáng, khoảng cách giữa hai khe là $a = 1\\text{ mm}$, khoảng cách từ mặt phẳng chứa hai khe đến màn quan sát là $D = 2\\text{ m}$, bước sóng ánh sáng là $\\lambda = 0,6\\,\\mu\\text{m}$. Khoảng vân $i$ trên màn bằng:",
      options: [
        { id: "A", label: "A", text: "$0,6\\text{ mm}$" },
        { id: "B", label: "B", text: "$1,2\\text{ mm}$" },
        { id: "C", label: "C", text: "$1,8\\text{ mm}$" },
        { id: "D", label: "D", text: "$2,4\\text{ mm}$" },
      ],
      correctAnswer: "B",
      explanation: "$i = \\frac{\\lambda D}{a} = \\frac{0,6 \\cdot 2}{1} = 1,2\\text{ mm}$.",
      defaultPoints: 2,
    },

    // ================= HÓA HỌC (5 câu) =================
    {
      id: "30000000-0000-4000-8000-000000000301",
      subjectSlug: "hoa-hoc",
      grade: "12",
      chapter: "Chương 1: Ester - Lipid",
      topic: "Danh pháp và tính chất Ester",
      questionType: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      content: "Thủy phân hoàn toàn ester $CH_3COOCH_3$ trong dung dịch $NaOH$ đun nóng thu được muối nào sau đây?",
      options: [
        { id: "A", label: "A", text: "$HCOONa$" },
        { id: "B", label: "B", text: "$CH_3COONa$" },
        { id: "C", label: "C", text: "$C_2H_5COONa$" },
        { id: "D", label: "D", text: "$CH_3ONa$" },
      ],
      correctAnswer: "B",
      explanation: "$CH_3COOCH_3 + NaOH \\xrightarrow{t^\\circ} CH_3COONa + CH_3OH$.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000302",
      subjectSlug: "hoa-hoc",
      grade: "12",
      chapter: "Chương 2: Carbohydrate",
      topic: "Phản ứng tráng bạc",
      questionType: "MULTIPLE_CHOICE",
      difficulty: "COMPREHENSION",
      content: "Những chất nào sau đây tham gia phản ứng tráng bạc khi đun nóng với dung dịch $AgNO_3/NH_3$?",
      options: [
        { id: "A", label: "A", text: "Glucose ($C_6H_{12}O_6$)" },
        { id: "B", label: "B", text: "Fructose ($C_6H_{12}O_6$)" },
        { id: "C", label: "C", text: "Saccharose ($C_{12}H_{22}O_{11}$)" },
        { id: "D", label: "D", text: "Methyl formate ($HCOOCH_3$)" },
      ],
      correctAnswer: ["A", "B", "D"],
      gradingConfig: { mode: "PARTIAL" },
      explanation: "Glucose, fructose (chuyển hóa trong môi trường kiềm) và các ester của formic acid đều tráng bạc; saccharose không có phản ứng này.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000303",
      subjectSlug: "hoa-hoc",
      grade: "12",
      chapter: "Chương 6: Đại cương kim loại",
      topic: "Tính chất hóa học kim loại",
      questionType: "SHORT_ANSWER",
      difficulty: "APPLICATION",
      content: "Hòa tan hoàn toàn $5,4\\text{ gam}$ nhôm ($Al$, $M = 27$) trong dung dịch $HCl$ dư. Thể tích khí $H_2$ thu được ở điều kiện chuẩn ($24,79\\text{ L/mol}$) bằng bao nhiêu lít (làm tròn đến 2 chữ số thập phân)?",
      options: null,
      correctAnswer: ["7.44", "7,437", "7.437"],
      gradingConfig: { isNumeric: true, tolerance: 0.02 },
      explanation: "$n_{Al} = 0,2\\text{ mol} \\Rightarrow n_{H_2} = 1,5 \\cdot 0,2 = 0,3\\text{ mol} \\Rightarrow V = 0,3 \\cdot 24,79 = 7,437\\text{ L}$.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000304",
      subjectSlug: "hoa-hoc",
      grade: "12",
      chapter: "Chương 3: Amine - Amino acid",
      topic: "Tính bazơ của amine",
      questionType: "TRUE_FALSE",
      difficulty: "COMPREHENSION",
      content: "Xét các nhận định sau về các hợp chất chứa nitơ:",
      options: [
        { id: "a", label: "a", text: "Aniline ($C_6H_5NH_2$) làm dung dịch quỳ tím chuyển sang màu xanh." },
        { id: "b", label: "b", text: "Methylamine ($CH_3NH_2$) là chất khí có mùi khai ở điều kiện thường." },
        { id: "c", label: "c", text: "Glycine ($H_2NCH_2COOH$) có tính lưỡng tính." },
        { id: "d", label: "d", text: "Dung dịch aniline phản ứng với nước bromine tạo kết tủa trắng." },
      ],
      correctAnswer: { a: false, b: true, c: true, d: true },
      gradingConfig: { mode: "VIETNAM_STANDARD" },
      explanation: "Aniline có tính bazơ rất yếu nên không làm đổi màu quỳ tím.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000305",
      subjectSlug: "hoa-hoc",
      grade: "12",
      chapter: "Chương 4: Polymer",
      topic: "Phân loại polymer",
      questionType: "MATCHING",
      difficulty: "RECOGNITION",
      content: "Ghép tên polymer ở cột trái với monomer tạo thành ở cột phải:",
      options: {
        left: [
          { id: "L1", text: "Polyethylene (PE)" },
          { id: "L2", text: "Poly(vinyl chloride) (PVC)" },
          { id: "L3", text: "Poly(methyl methacrylate)" },
        ],
        right: [
          { id: "R1", text: "$CH_2=CH_2$" },
          { id: "R2", text: "$CH_2=CH-Cl$" },
          { id: "R3", text: "$CH_2=C(CH_3)COOCH_3$" },
        ],
      },
      correctAnswer: { L1: "R1", L2: "R2", L3: "R3" },
      gradingConfig: { mode: "PARTIAL" },
      explanation: "Các polymer trùng hợp tương ứng với monomer ethylene, vinyl chloride và methyl methacrylate.",
      defaultPoints: 2,
    },

    // ================= LỊCH SỬ (5 câu) =================
    {
      id: "30000000-0000-4000-8000-000000000401",
      subjectSlug: "lich-su",
      grade: "12",
      chapter: "Cách mạng tháng Tám 1945",
      topic: "Tổng khởi nghĩa tháng Tám",
      questionType: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      content: "Ngày 2-9-1945, tại Quảng trường Ba Đình (Hà Nội), Chủ tịch Hồ Chí Minh đọc bản Tuyên ngôn Độc lập, khai sinh ra:",
      options: [
        { id: "A", label: "A", text: "Nước Việt Nam Dân chủ Cộng hòa" },
        { id: "B", label: "B", text: "Cộng hòa Xã hội chủ nghĩa Việt Nam" },
        { id: "C", label: "C", text: "Mặt trận Việt Minh" },
        { id: "D", label: "D", text: "Chính phủ Lâm thời Cách mạng" },
      ],
      correctAnswer: "A",
      explanation: "Ngày 2/9/1945 đánh dấu sự ra đời của nước Việt Nam Dân chủ Cộng hòa.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000402",
      subjectSlug: "lich-su",
      grade: "12",
      chapter: "Kháng chiến chống Pháp",
      topic: "Chiến dịch Điện Biên Phủ 1954",
      questionType: "SINGLE_CHOICE",
      difficulty: "COMPREHENSION",
      content: "Thắng lợi nào của quân dân Việt Nam đã làm phá sản hoàn toàn Kế hoạch Nava của thực dân Pháp và có can thiệp của Mĩ?",
      options: [
        { id: "A", label: "A", text: "Chiến dịch Việt Bắc thu - đông 1947" },
        { id: "B", label: "B", text: "Chiến dịch Biên giới thu - đông 1950" },
        { id: "C", label: "C", text: "Chiến dịch Điện Biên Phủ 1954" },
        { id: "D", label: "D", text: "Chiến dịch Hòa Bình 1951 - 1952" },
      ],
      correctAnswer: "C",
      explanation: "Chiến thắng Điện Biên Phủ (7/5/1954) đập tan hoàn toàn Kế hoạch Nava, tạo cơ sở quyết định tại Hội nghị Giơnevơ.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000403",
      subjectSlug: "lich-su",
      grade: "12",
      chapter: "Trật tự thế giới sau 1945",
      topic: "Hội nghị Ianta và Liên hợp quốc",
      questionType: "TRUE_FALSE",
      difficulty: "COMPREHENSION",
      content: "Xét các nhận định về tổ chức ASEAN và quá trình hội nhập khu vực:",
      options: [
        { id: "a", label: "a", text: "ASEAN được thành lập ngày 8-8-1967 tại Băng Cốc (Thái Lan)." },
        { id: "b", label: "b", text: "Việt Nam chính thức gia nhập ASEAN vào năm 1995." },
        { id: "c", label: "c", text: "Khi mới thành lập, ASEAN gồm 10 nước thành viên." },
        { id: "d", label: "d", text: "Cộng đồng ASEAN chính thức được thành lập vào cuối năm 2015." },
      ],
      correctAnswer: { a: true, b: true, c: false, d: true },
      gradingConfig: { mode: "VIETNAM_STANDARD" },
      explanation: "Khi mới thành lập năm 1967, ASEAN gồm 5 quốc gia sáng lập: Indonesia, Malaysia, Philippines, Singapore và Thái Lan.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000404",
      subjectSlug: "lich-su",
      grade: "12",
      chapter: "Kháng chiến chống Mĩ",
      topic: "Các mốc sự kiện lịch sử",
      questionType: "MATCHING",
      difficulty: "APPLICATION",
      content: "Ghép sự kiện lịch sử ở cột trái với mốc thời gian tương ứng ở cột phải:",
      options: {
        left: [
          { id: "L1", text: "Hiệp định Giơnevơ về Đông Dương" },
          { id: "L2", text: "Hiệp định Pari về Việt Nam" },
          { id: "L3", text: "Đại hội Đổi mới lần thứ VI" },
        ],
        right: [
          { id: "R1", text: "Năm 1954" },
          { id: "R2", text: "Năm 1973" },
          { id: "R3", text: "Năm 1986" },
        ],
      },
      correctAnswer: { L1: "R1", L2: "R2", L3: "R3" },
      gradingConfig: { mode: "PARTIAL" },
      explanation: "Giơnevơ: 21/7/1954; Pari: 27/1/1973; Đại hội VI: tháng 12/1986.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000405",
      subjectSlug: "lich-su",
      grade: "12",
      chapter: "Việt Nam 1945 - 1975",
      topic: "Đánh giá lịch sử",
      questionType: "ESSAY",
      difficulty: "HIGH_APPLICATION",
      content: "Phân tích ý nghĩa lịch sử của Chiến thắng Điện Biên Phủ năm 1954 đối với dân tộc Việt Nam và phong trào giải phóng dân tộc trên thế giới.",
      options: null,
      correctAnswer: null,
      gradingConfig: { rubric: "Nêu đúng ý nghĩa trong nước (1.0đ) và ý nghĩa quốc tế (1.0đ)." },
      explanation: null,
      defaultPoints: 2,
    },

    // ================= SINH HỌC (4 câu) =================
    {
      id: "30000000-0000-4000-8000-000000000501",
      subjectSlug: "sinh-hoc",
      grade: "12",
      chapter: "Chương 1: Cơ chế di truyền",
      topic: "Nhân đôi ADN và Phiên mã",
      questionType: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      content: "Trong quá trình nhân đôi ADN, enzyme nào trực tiếp xúc tác lắp ráp các nucleotide tự do theo nguyên tắc bổ sung?",
      options: [
        { id: "A", label: "A", text: "ARN polymerase" },
        { id: "B", label: "B", text: "ADN polymerase" },
        { id: "C", label: "C", text: "Ligase" },
        { id: "D", label: "D", text: "Restrictase" },
      ],
      correctAnswer: "B",
      explanation: "ADN polymerase tổng hợp mạch mới theo chiều 5' -> 3' dựa trên mạch khuôn.",
      defaultPoints: 2.5,
    },
    {
      id: "30000000-0000-4000-8000-000000000502",
      subjectSlug: "sinh-hoc",
      grade: "12",
      chapter: "Chương 2: Quy luật di truyền",
      topic: "Quy luật Menđen",
      questionType: "SHORT_ANSWER",
      difficulty: "APPLICATION",
      content: "Ở đậu Hà Lan, alen A quy định hạt vàng trội hoàn toàn so với alen a quy định hạt xanh. Cho phép lai $Aa \\times Aa$, tỉ lệ kiểu hình hạt vàng ở $F_1$ chiếm bao nhiêu phần trăm (nhập số nguyên)?",
      options: null,
      correctAnswer: ["75", "75%"],
      gradingConfig: { isNumeric: false, trimWhitespace: true },
      explanation: "$Aa \\times Aa \\rightarrow 1AA : 2Aa : 1aa$. Tỉ lệ hạt vàng ($A-$) là $3/4 = 75\\%$.",
      defaultPoints: 2.5,
    },
    {
      id: "30000000-0000-4000-8000-000000000503",
      subjectSlug: "sinh-hoc",
      grade: "12",
      chapter: "Chương 1: Cơ chế di truyền",
      topic: "Mã di truyền",
      questionType: "MULTIPLE_CHOICE",
      difficulty: "COMPREHENSION",
      content: "Chọn các bộ ba kết thúc (không mã hóa amino acid) trên phân tử mARN:",
      options: [
        { id: "A", label: "A", text: "5'-UAA-3'" },
        { id: "B", label: "B", text: "5'-UAG-3'" },
        { id: "C", label: "C", text: "5'-AUG-3'" },
        { id: "D", label: "D", text: "5'-UGA-3'" },
      ],
      correctAnswer: ["A", "B", "D"],
      gradingConfig: { mode: "PARTIAL" },
      explanation: "Có 3 bộ ba kết thúc là UAA, UAG, UGA; AUG là bộ ba mở đầu.",
      defaultPoints: 2.5,
    },
    {
      id: "30000000-0000-4000-8000-000000000504",
      subjectSlug: "sinh-hoc",
      grade: "12",
      chapter: "Chương 3: Di truyền quần thể",
      topic: "Cấu trúc di truyền Hardy-Weinberg",
      questionType: "TRUE_FALSE",
      difficulty: "COMPREHENSION",
      content: "Một quần thể ngẫu phối đang ở trạng thái cân bằng di truyền có tần số alen $A = 0,6$ và $a = 0,4$:",
      options: [
        { id: "a", label: "a", text: "Tỉ lệ kiểu gen đồng hợp trội $AA$ là $0,36$." },
        { id: "b", label: "b", text: "Tỉ lệ kiểu gen dị hợp $Aa$ là $0,48$." },
        { id: "c", label: "c", text: "Tỉ lệ kiểu gen đồng hợp lặn $aa$ là $0,16$." },
        { id: "d", label: "d", text: "Nếu không có nhân tố tiến hóa, thế hệ sau tỉ lệ $Aa$ sẽ giảm đi một nửa." },
      ],
      correctAnswer: { a: true, b: true, c: true, d: false },
      gradingConfig: { mode: "VIETNAM_STANDARD" },
      explanation: "Quần thể ngẫu phối cân bằng di truyền giữ nguyên thành phần kiểu gen qua các thế hệ.",
      defaultPoints: 2.5,
    },

    // ================= TIN HỌC (5 câu — có Code C++ & Python) =================
    {
      id: "30000000-0000-4000-8000-000000000601",
      subjectSlug: "tin-hoc",
      grade: "12",
      chapter: "Lập trình C++",
      topic: "Đọc hiểu vòng lặp và hàm",
      questionType: "SHORT_ANSWER",
      difficulty: "COMPREHENSION",
      content: "Cho đoạn mã C++ bên dưới. Giá trị in ra màn hình sau khi thực thi đoạn chương trình là bao nhiêu?",
      codeSnippet: {
        language: "cpp",
        code: `#include <iostream>
using namespace std;

int main() {
    int s = 0;
    for (int i = 1; i <= 5; i++) {
        if (i % 2 == 1) s += i * 2;
    }
    cout << s;
    return 0;
}`,
      },
      options: null,
      correctAnswer: ["18"],
      gradingConfig: { isNumeric: true, tolerance: 0 },
      explanation: "Các số lẻ $i \\in \\{1, 3, 5\\}$. Do đó $s = 2(1 + 3 + 5) = 18$.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000602",
      subjectSlug: "tin-hoc",
      grade: "12",
      chapter: "Lập trình Python",
      topic: "Danh sách và List Comprehension",
      questionType: "SINGLE_CHOICE",
      difficulty: "COMPREHENSION",
      content: "Kết quả in ra của đoạn mã Python sau là gì?",
      codeSnippet: {
        language: "python",
        code: `nums = [2, 5, 8, 11, 14]
res = [x // 2 for x in nums if x % 2 == 0]
print(sum(res))`,
      },
      options: [
        { id: "A", label: "A", text: "10" },
        { id: "B", label: "B", text: "12" },
        { id: "C", label: "C", text: "24" },
        { id: "D", label: "D", text: "16" },
      ],
      correctAnswer: "B",
      explanation: "Các phần tử chẵn là `[2, 8, 14]`. Chia lấy phần nguyên cho 2 được `[1, 4, 7]`. Tổng `sum(res) = 1 + 4 + 7 = 12`.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000603",
      subjectSlug: "tin-hoc",
      grade: "12",
      chapter: "Thuật toán và Độ phức tạp",
      topic: "Tìm kiếm và Sắp xếp",
      questionType: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      content: "Độ phức tạp thời gian trong trường hợp xấu nhất của thuật toán Tìm kiếm nhị phân (Binary Search) trên mảng đã sắp xếp gồm $n$ phần tử là:",
      options: [
        { id: "A", label: "A", text: "$O(1)$" },
        { id: "B", label: "B", text: "$O(\\log n)$" },
        { id: "C", label: "C", text: "$O(n)$" },
        { id: "D", label: "D", text: "$O(n \\log n)$" },
      ],
      correctAnswer: "B",
      explanation: "Mỗi bước tìm kiếm nhị phân loại bỏ một nửa không gian tìm kiếm nên độ phức tạp là $O(\\log n)$.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000604",
      subjectSlug: "tin-hoc",
      grade: "12",
      chapter: "Cơ sở dữ liệu quan hệ",
      topic: "Ngôn ngữ truy vấn SQL",
      questionType: "TRUE_FALSE",
      difficulty: "COMPREHENSION",
      content: "Cho bảng `HOCSINH(MaHS, HoTen, Lop, DiemTB)`. Xét các phát biểu sau về câu lệnh SQL:",
      options: [
        { id: "a", label: "a", text: "`SELECT * FROM HOCSINH WHERE Lop = '12A1';` lọc ra toàn bộ học sinh lớp 12A1." },
        { id: "b", label: "b", text: "`ORDER BY DiemTB DESC` sắp xếp danh sách theo điểm trung bình tăng dần." },
        { id: "c", label: "c", text: "`PRIMARY KEY` đảm bảo giá trị khóa chính là duy nhất và không NULL." },
        { id: "d", label: "d", text: "Hàm `COUNT(*)` dùng để đếm số lượng bản ghi thỏa điều kiện truy vấn." },
      ],
      correctAnswer: { a: true, b: false, c: true, d: true },
      gradingConfig: { mode: "VIETNAM_STANDARD" },
      explanation: "Từ khóa `DESC` sắp xếp theo thứ tự giảm dần (Descending), còn tăng dần là `ASC`.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000605",
      subjectSlug: "tin-hoc",
      grade: "12",
      chapter: "Đệ quy và Quy hoạch động",
      topic: "Phân tích hàm đệ quy",
      questionType: "SHORT_ANSWER",
      difficulty: "APPLICATION",
      content: "Cho hàm Python đệ quy bên dưới. Giá trị trả về của lời gọi `f(5)` là bao nhiêu?",
      codeSnippet: {
        language: "python",
        code: `def f(n):
    if n <= 1:
        return 1
    return f(n - 1) + f(n - 2)`,
      },
      options: null,
      correctAnswer: ["8"],
      gradingConfig: { isNumeric: true, tolerance: 0 },
      explanation: "`f(0)=1, f(1)=1, f(2)=2, f(3)=3, f(4)=5, f(5)=8`.",
      defaultPoints: 2,
    },

    // ================= TIẾNG ANH (5 câu) =================
    {
      id: "30000000-0000-4000-8000-000000000701",
      subjectSlug: "tieng-anh",
      grade: "12",
      chapter: "Grammar & Vocabulary",
      topic: "Conditional Sentences",
      questionType: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      content: "If she ______ harder last semester, she would have passed the entrance examination with flying colors.",
      options: [
        { id: "A", label: "A", text: "studies" },
        { id: "B", label: "B", text: "studied" },
        { id: "C", label: "C", text: "had studied" },
        { id: "D", label: "D", text: "would study" },
      ],
      correctAnswer: "C",
      explanation: "Câu điều kiện loại 3 diễn tả giả thiết trái với quá khứ: `If + S + had + V3/ed, S + would have + V3/ed`.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000702",
      subjectSlug: "tieng-anh",
      grade: "12",
      chapter: "Grammar & Vocabulary",
      topic: "Prepositions & Phrasal Verbs",
      questionType: "FILL_IN_BLANK",
      difficulty: "COMPREHENSION",
      content: "Complete the sentences with the appropriate prepositions: 1) Scientists are looking {{1}} renewable energy alternatives. 2) The conference was put {{2}} until next month due to severe weather.",
      options: { blankIds: ["1", "2"] },
      correctAnswer: { "1": ["for", "into"], "2": ["off"] },
      gradingConfig: {
        mode: "PARTIAL",
        blanks: [
          { id: "1", acceptedAnswers: ["for", "into"], caseSensitive: false },
          { id: "2", acceptedAnswers: ["off"], caseSensitive: false },
        ],
      },
      explanation: "`look for/into` = tìm kiếm/nghiên cứu; `put off` = trì hoãn.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000703",
      subjectSlug: "tieng-anh",
      grade: "12",
      chapter: "Word Formation",
      topic: "Academic Collocations",
      questionType: "MATCHING",
      difficulty: "COMPREHENSION",
      content: "Match each verb on the left with the noun on the right to form a natural English collocation:",
      options: {
        left: [
          { id: "L1", text: "make" },
          { id: "L2", text: "conduct" },
          { id: "L3", text: "bridge" },
        ],
        right: [
          { id: "R1", text: "a significant contribution" },
          { id: "R2", text: "an experiment" },
          { id: "R3", text: "the digital divide" },
        ],
      },
      correctAnswer: { L1: "R1", L2: "R2", L3: "R3" },
      gradingConfig: { mode: "PARTIAL" },
      explanation: "`make a contribution`, `conduct an experiment`, `bridge the digital divide`.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000704",
      subjectSlug: "tieng-anh",
      grade: "12",
      chapter: "Reading Comprehension",
      topic: "Technology & Environment",
      questionType: "SINGLE_CHOICE",
      difficulty: "APPLICATION",
      content: "Read the excerpt: *\"Urban green spaces not only mitigate the urban heat island effect by cooling surrounding air through evapotranspiration, but also provide vital biodiversity corridors for native pollinators.\"* What is the primary benefit highlighted?",
      options: [
        { id: "A", label: "A", text: "Increasing commercial real estate prices" },
        { id: "B", label: "B", text: "Reducing city heat and supporting local ecosystems" },
        { id: "C", label: "C", text: "Replacing public transportation networks" },
        { id: "D", label: "D", text: "Eliminating industrial air pollution completely" },
      ],
      correctAnswer: "B",
      explanation: "Đoạn văn nhấn mạnh 2 lợi ích: giảm hiệu ứng đảo nhiệt đô thị và duy trì hành lang đa dạng sinh học.",
      defaultPoints: 2,
    },
    {
      id: "30000000-0000-4000-8000-000000000705",
      subjectSlug: "tieng-anh",
      grade: "12",
      chapter: "Writing",
      topic: "Short Essay",
      questionType: "ESSAY",
      difficulty: "HIGH_APPLICATION",
      content: "Write a short paragraph (100–130 words) in English discussing one practical benefit of standardized online examinations for high school students.",
      options: null,
      correctAnswer: null,
      gradingConfig: { rubric: "Task achievement (0.5đ), Coherence & cohesion (0.5đ), Vocabulary & grammar accuracy (1.0đ)." },
      explanation: null,
      defaultPoints: 2,
    },
  ];

  const questionMap = new Map<string, SeedQuestionSpec>();
  for (const q of questions) {
    questionMap.set(q.id, q);
    const subjId = subjectIdBySlug.get(q.subjectSlug)!;
    const bankId = bankIdBySlug.get(q.subjectSlug) ?? null;
    await execute(
      `INSERT INTO questions
       (id, subject_id, question_bank_id, grade, chapter, topic, question_type, difficulty,
        content, media, code_snippet, options, correct_answer, grading_config, explanation,
        default_points, group_key, status, created_by, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, 'ACTIVE', $18, $19, $20)
       ON CONFLICT (id) DO UPDATE SET
         content = EXCLUDED.content,
         media = EXCLUDED.media,
         code_snippet = EXCLUDED.code_snippet,
         options = EXCLUDED.options,
         correct_answer = EXCLUDED.correct_answer,
         grading_config = EXCLUDED.grading_config,
         explanation = EXCLUDED.explanation,
         updated_at = EXCLUDED.updated_at`,
      [
        q.id,
        subjId,
        bankId,
        q.grade,
        q.chapter,
        q.topic,
        q.questionType,
        q.difficulty,
        q.content,
        toJsonParam(q.media ?? []),
        toJsonParam(q.codeSnippet ?? null),
        toJsonParam(q.options),
        toJsonParam(q.correctAnswer),
        toJsonParam(q.gradingConfig ?? null),
        q.explanation ?? null,
        q.defaultPoints,
        q.groupKey ?? null,
        adminId,
        now,
        now,
      ]
    );
  }

  // 5. Published Exams covering all 7 subjects + Scheduled + Access Code exam
  const examDefinitions = [
    {
      id: "40000000-0000-4000-8000-000000000001",
      title: "Đề thi thử THPT Quốc gia môn Toán — Đề số 01 (Đầy đủ 7 dạng câu hỏi)",
      slug: "de-thi-thu-thpt-mon-toan-so-01",
      subjectSlug: "toan-hoc",
      grade: "12",
      examType: "Thi thử THPT Quốc gia",
      description: "Đề thi tổng hợp kiến thức Giải tích & Hàm số, tích hợp đầy đủ 7 định dạng câu hỏi trắc nghiệm, đúng/sai, điền khuyết, ghép đôi và tự luận.",
      rules: "Thí sinh làm bài nghiêm túc trong 45 phút. Hệ thống tự động lưu đáp án theo thời gian thực và ghi nhận trạng thái kết nối.",
      durationMinutes: 45,
      attemptLimit: 3,
      shuffleQuestions: false,
      shuffleOptions: false,
      resultPolicy: "IMMEDIATE",
      answerReviewPolicy: "WITH_EXPLANATION",
      accessMode: "PUBLIC",
      status: "OPEN",
      startOffsetHours: -24,
      endOffsetHours: 24 * 30,
      questionIds: [
        "30000000-0000-4000-8000-000000000101",
        "30000000-0000-4000-8000-000000000105",
        "30000000-0000-4000-8000-000000000108",
        "30000000-0000-4000-8000-000000000110",
        "30000000-0000-4000-8000-000000000111",
        "30000000-0000-4000-8000-000000000112",
        "30000000-0000-4000-8000-000000000113",
        "30000000-0000-4000-8000-000000000116",
        "30000000-0000-4000-8000-000000000118",
      ],
    },
    {
      id: "40000000-0000-4000-8000-000000000002",
      title: "Kiểm tra chuyên đề Vật lí 12 — Dao động, Sóng & Điện xoay chiều",
      slug: "kiem-tra-vat-li-12-chuyen-de-tong-hop",
      subjectSlug: "vat-li",
      grade: "12",
      examType: "Kiểm tra chuyên đề",
      description: "Đánh giá kiến thức trọng tâm Dao động cơ, Sóng ánh sáng và Mạch RLC có sơ đồ mạch điện.",
      rules: "Làm bài độc lập trong 30 phút. Cho phép sử dụng máy tính cầm tay.",
      durationMinutes: 30,
      attemptLimit: 3,
      shuffleQuestions: false,
      shuffleOptions: false,
      resultPolicy: "IMMEDIATE",
      answerReviewPolicy: "WITH_EXPLANATION",
      accessMode: "PUBLIC",
      status: "OPEN",
      startOffsetHours: -24,
      endOffsetHours: 24 * 30,
      questionIds: [
        "30000000-0000-4000-8000-000000000201",
        "30000000-0000-4000-8000-000000000202",
        "30000000-0000-4000-8000-000000000203",
        "30000000-0000-4000-8000-000000000204",
        "30000000-0000-4000-8000-000000000205",
      ],
    },
    {
      id: "40000000-0000-4000-8000-000000000003",
      title: "Đề kiểm tra Hóa học 12 — Ester, Carbohydrate & Polymer",
      slug: "kiem-tra-hoa-hoc-12-ester-carbohydrate",
      subjectSlug: "hoa-hoc",
      grade: "12",
      examType: "Kiểm tra định kỳ",
      description: "Tổng hợp phương trình phản ứng hữu cơ, tính toán kim loại và ghép đôi monomer.",
      rules: "Thí sinh làm bài trong 25 phút.",
      durationMinutes: 25,
      attemptLimit: 3,
      shuffleQuestions: false,
      shuffleOptions: false,
      resultPolicy: "IMMEDIATE",
      answerReviewPolicy: "WITH_EXPLANATION",
      accessMode: "PUBLIC",
      status: "OPEN",
      startOffsetHours: -24,
      endOffsetHours: 24 * 30,
      questionIds: [
        "30000000-0000-4000-8000-000000000301",
        "30000000-0000-4000-8000-000000000302",
        "30000000-0000-4000-8000-000000000303",
        "30000000-0000-4000-8000-000000000304",
        "30000000-0000-4000-8000-000000000305",
      ],
    },
    {
      id: "40000000-0000-4000-8000-000000000004",
      title: "Đề thi Lịch sử Việt Nam hiện đại — Giai đoạn 1945–1986",
      slug: "de-thi-lich-su-viet-nam-1945-1986",
      subjectSlug: "lich-su",
      grade: "12",
      examType: "Kiểm tra học kỳ",
      description: "Kiểm tra các cột mốc lịch sử trọng đại từ Cách mạng tháng Tám đến công cuộc Đổi mới.",
      rules: "Thí sinh trả lời đầy đủ phần trắc nghiệm và câu tự luận phân tích cuối đề.",
      durationMinutes: 35,
      attemptLimit: 2,
      shuffleQuestions: false,
      shuffleOptions: false,
      resultPolicy: "IMMEDIATE",
      answerReviewPolicy: "WITH_EXPLANATION",
      accessMode: "PUBLIC",
      status: "OPEN",
      startOffsetHours: -24,
      endOffsetHours: 24 * 30,
      questionIds: [
        "30000000-0000-4000-8000-000000000401",
        "30000000-0000-4000-8000-000000000402",
        "30000000-0000-4000-8000-000000000403",
        "30000000-0000-4000-8000-000000000404",
        "30000000-0000-4000-8000-000000000405",
      ],
    },
    {
      id: "40000000-0000-4000-8000-000000000005",
      subjectSlug: "sinh-hoc",
      title: "Kiểm tra Sinh học 12 — Di truyền học phân tử & Quần thể",
      slug: "kiem-tra-sinh-hoc-12-di-truyen",
      grade: "12",
      examType: "Kiểm tra 1 tiết",
      description: "Đánh giá kiến thức cơ chế nhân đôi ADN, mã di truyền và cân bằng Hardy-Weinberg.",
      rules: "Thời gian làm bài 20 phút.",
      durationMinutes: 20,
      attemptLimit: 3,
      shuffleQuestions: false,
      shuffleOptions: false,
      resultPolicy: "IMMEDIATE",
      answerReviewPolicy: "WITH_EXPLANATION",
      accessMode: "PUBLIC",
      status: "OPEN",
      startOffsetHours: -24,
      endOffsetHours: 24 * 30,
      questionIds: [
        "30000000-0000-4000-8000-000000000501",
        "30000000-0000-4000-8000-000000000502",
        "30000000-0000-4000-8000-000000000503",
        "30000000-0000-4000-8000-000000000504",
      ],
    },
    {
      id: "40000000-0000-4000-8000-000000000006",
      subjectSlug: "tin-hoc",
      title: "Đề thi Tin học 12 — Lập trình C++ / Python & Truy vấn SQL",
      slug: "de-thi-tin-hoc-12-cpp-python-sql",
      grade: "12",
      examType: "Thi thử chuyên đề",
      description: "Đọc hiểu mã nguồn C++, Python, phân tích đệ quy và truy vấn cơ sở dữ liệu.",
      rules: "Không sử dụng trình biên dịch ngoài trong thời gian làm bài.",
      durationMinutes: 30,
      attemptLimit: 3,
      shuffleQuestions: false,
      shuffleOptions: false,
      resultPolicy: "IMMEDIATE",
      answerReviewPolicy: "WITH_EXPLANATION",
      accessMode: "PUBLIC",
      status: "OPEN",
      startOffsetHours: -24,
      endOffsetHours: 24 * 30,
      questionIds: [
        "30000000-0000-4000-8000-000000000601",
        "30000000-0000-4000-8000-000000000602",
        "30000000-0000-4000-8000-000000000603",
        "30000000-0000-4000-8000-000000000604",
        "30000000-0000-4000-8000-000000000605",
      ],
    },
    {
      id: "40000000-0000-4000-8000-000000000007",
      subjectSlug: "tieng-anh",
      title: "Đề thi Tiếng Anh 12 — Ngữ pháp, Đọc hiểu & Viết đoạn văn",
      slug: "de-thi-tieng-anh-12-tong-hop",
      grade: "12",
      examType: "Thi thử THPT",
      description: "Kiểm tra cấu trúc câu điều kiện, collocations, đọc hiểu học thuật và viết đoạn văn ngắn.",
      rules: "Thí sinh hoàn thành cả 5 phần trong thời gian 35 phút.",
      durationMinutes: 35,
      attemptLimit: 3,
      shuffleQuestions: false,
      shuffleOptions: false,
      resultPolicy: "IMMEDIATE",
      answerReviewPolicy: "WITH_EXPLANATION",
      accessMode: "PUBLIC",
      status: "OPEN",
      startOffsetHours: -24,
      endOffsetHours: 24 * 30,
      questionIds: [
        "30000000-0000-4000-8000-000000000701",
        "30000000-0000-4000-8000-000000000702",
        "30000000-0000-4000-8000-000000000703",
        "30000000-0000-4000-8000-000000000704",
        "30000000-0000-4000-8000-000000000705",
      ],
    },
    {
      id: "40000000-0000-4000-8000-000000000008",
      subjectSlug: "toan-hoc",
      title: "Kỳ thi Học sinh giỏi Toán cấp Trường (Đề bảo mật bằng Mã dự thi)",
      slug: "ky-thi-hsg-toan-ma-du-thi",
      grade: "12",
      examType: "Thi chọn học sinh giỏi",
      description: "Kỳ thi nội bộ yêu cầu nhập mã dự thi do giám thị cung cấp trước khi bắt đầu.",
      rules: "Sử dụng mã dự thi EXAM2026 để mở phòng thi. Chỉ cho phép 1 lượt dự thi.",
      durationMinutes: 60,
      attemptLimit: 1,
      shuffleQuestions: true,
      shuffleOptions: true,
      resultPolicy: "IMMEDIATE",
      answerReviewPolicy: "WITH_CORRECT_ANSWER",
      accessMode: "ACCESS_CODE",
      status: "OPEN",
      startOffsetHours: -12,
      endOffsetHours: 24 * 30,
      questionIds: [
        "30000000-0000-4000-8000-000000000102",
        "30000000-0000-4000-8000-000000000106",
        "30000000-0000-4000-8000-000000000110",
        "30000000-0000-4000-8000-000000000115",
        "30000000-0000-4000-8000-000000000116",
      ],
    },
    {
      id: "40000000-0000-4000-8000-000000000009",
      subjectSlug: "vat-li",
      title: "Kỳ thi Khảo sát chất lượng Vật lí 12 — Đợt 2 (Sắp diễn ra)",
      slug: "khao-sat-chat-luong-vat-li-dot-2",
      grade: "12",
      examType: "Khảo sát chất lượng",
      description: "Đợt khảo sát định kỳ toàn khối 12 dự kiến mở đề vào tuần tới.",
      rules: "Đề thi sẽ tự động mở đúng thời gian quy định.",
      durationMinutes: 50,
      attemptLimit: 1,
      shuffleQuestions: true,
      shuffleOptions: true,
      resultPolicy: "AFTER_EXAM_END",
      answerReviewPolicy: "WITH_EXPLANATION",
      accessMode: "PUBLIC",
      status: "SCHEDULED",
      startOffsetHours: 48,
      endOffsetHours: 24 * 14,
      questionIds: [
        "30000000-0000-4000-8000-000000000201",
        "30000000-0000-4000-8000-000000000202",
        "30000000-0000-4000-8000-000000000203",
      ],
    },
  ];

  const baseMs = Date.now();
  for (const ex of examDefinitions) {
    const subjId = subjectIdBySlug.get(ex.subjectSlug)!;
    const startAt = new Date(baseMs + ex.startOffsetHours * 3600 * 1000).toISOString();
    const endAt = new Date(baseMs + ex.endOffsetHours * 3600 * 1000).toISOString();
    const totalPoints = Number(
      ex.questionIds.reduce((sum, qid) => sum + (questionMap.get(qid)?.defaultPoints ?? 1), 0).toFixed(2)
    );

    await execute(
      `INSERT INTO exams
       (id, title, slug, subject_id, grade, exam_type, description, rules, duration_minutes,
        total_points, rounding_precision, attempt_limit, shuffle_questions, shuffle_options,
        show_question_points, result_policy, answer_review_policy, late_join_policy, access_mode,
        exam_start_at, exam_end_at, status, generation_mode, created_by, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 2, $11, $12, $13, $14, $15, $16, 'CLAMP_TO_END', $17, $18, $19, $20, 'MANUAL', $21, $22, $23)
       ON CONFLICT (slug) DO UPDATE SET
         title = EXCLUDED.title,
         total_points = EXCLUDED.total_points,
         status = EXCLUDED.status,
         exam_start_at = EXCLUDED.exam_start_at,
         exam_end_at = EXCLUDED.exam_end_at,
         updated_at = EXCLUDED.updated_at`,
      [
        ex.id,
        ex.title,
        ex.slug,
        subjId,
        ex.grade,
        ex.examType,
        ex.description,
        ex.rules,
        ex.durationMinutes,
        totalPoints,
        ex.attemptLimit,
        ex.shuffleQuestions,
        ex.shuffleOptions,
        true,
        ex.resultPolicy,
        ex.answerReviewPolicy,
        ex.accessMode,
        startAt,
        endAt,
        ex.status,
        adminId,
        now,
        now,
      ]
    );

    await execute(`DELETE FROM exam_questions WHERE exam_id = $1`, [ex.id]);
    for (let i = 0; i < ex.questionIds.length; i++) {
      const qSpec = questionMap.get(ex.questionIds[i])!;
      const snap: SnapshotQuestion = {
        questionId: qSpec.id,
        orderIndex: i + 1,
        points: qSpec.defaultPoints,
        questionType: qSpec.questionType,
        difficulty: qSpec.difficulty,
        chapter: qSpec.chapter,
        topic: qSpec.topic,
        content: qSpec.content,
        media: qSpec.media ?? [],
        codeSnippet: qSpec.codeSnippet ?? null,
        options: qSpec.options,
        correctAnswer: qSpec.correctAnswer,
        gradingConfig: qSpec.gradingConfig ?? null,
        explanation: qSpec.explanation ?? null,
        groupKey: qSpec.groupKey ?? null,
      };
      await execute(
        `INSERT INTO exam_questions (id, exam_id, question_id, order_index, points, question_snapshot, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [newId(), ex.id, qSpec.id, i + 1, qSpec.defaultPoints, toJsonParam(snap), now]
      );
    }
  }

  // 6. Access code for Exam 8 (EXAM2026)
  await execute(
    `INSERT INTO exam_access_codes (id, exam_id, code_hash, code_hint, expires_at, max_uses, current_uses, is_active, created_by, created_at)
     VALUES ($1, $2, $3, 'EXAM****', $4, 500, 0, $5, $6, $7)
     ON CONFLICT (code_hash) DO NOTHING`,
    [
      "50000000-0000-4000-8000-000000000001",
      "40000000-0000-4000-8000-000000000008",
      hashAccessCode("EXAM2026"),
      new Date(baseMs + 30 * 24 * 3600 * 1000).toISOString(),
      true,
      adminId,
      now,
    ]
  );

  // 7. Sample welcome notifications for students
  const existingNotif = await queryOne<{ id: string }>(
    `SELECT id FROM notifications WHERE user_id = $1 LIMIT 1`,
    [student1Id]
  );
  if (!existingNotif) {
    await execute(
      `INSERT INTO notifications (id, user_id, type, title, content, link_url, is_read, created_at)
       VALUES ($1, $2, 'EXAM_OPEN', $3, $4, $5, $6, $7)`,
      [
        newId(),
        student1Id,
        "Kỳ thi mới đang mở: Đề thi thử THPT Quốc gia môn Toán — Đề số 01",
        "Đề thi tổng hợp gồm 9 câu hỏi đa dạng định dạng đã sẵn sàng. Thời gian làm bài 45 phút.",
        "/exams/40000000-0000-4000-8000-000000000001",
        false,
        now,
      ]
    );
  }

  console.log("EXAMHUB database seeded successfully (7 subjects, 48 rich questions, 9 exams).");
}

if (require.main === module) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
