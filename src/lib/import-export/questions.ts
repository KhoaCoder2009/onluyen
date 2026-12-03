import * as XLSX from "xlsx";
import { query } from "@/lib/db";
import type {
  ChoiceOption,
  CorrectAnswer,
  DifficultyLevel,
  GradingConfig,
  QuestionOptions,
  QuestionType,
  TrueFalseStatement,
} from "@/lib/types";

export interface ParsedImportQuestion {
  rowNumber: number;
  subjectSlug: string;
  subjectId: string | null;
  grade: string;
  chapter: string;
  topic: string;
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  content: string;
  options: QuestionOptions;
  correctAnswer: CorrectAnswer;
  gradingConfig: GradingConfig | null;
  explanation: string | null;
  defaultPoints: number;
  errors: string[];
  raw: Record<string, string>;
}

const VALID_TYPES = new Set<QuestionType>([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "TRUE_FALSE",
  "SHORT_ANSWER",
  "FILL_IN_BLANK",
  "MATCHING",
  "ESSAY",
]);

const VALID_DIFFS = new Set<DifficultyLevel>([
  "RECOGNITION",
  "COMPREHENSION",
  "APPLICATION",
  "HIGH_APPLICATION",
]);

const DIFF_ALIASES: Record<string, DifficultyLevel> = {
  RECOGNITION: "RECOGNITION",
  "NHẬN BIẾT": "RECOGNITION",
  NB: "RECOGNITION",
  COMPREHENSION: "COMPREHENSION",
  "THÔNG HIỂU": "COMPREHENSION",
  TH: "COMPREHENSION",
  APPLICATION: "APPLICATION",
  "VẬN DỤNG": "APPLICATION",
  VD: "APPLICATION",
  HIGH_APPLICATION: "HIGH_APPLICATION",
  "VẬN DỤNG CAO": "HIGH_APPLICATION",
  VDC: "HIGH_APPLICATION",
};

const TYPE_ALIASES: Record<string, QuestionType> = {
  SINGLE_CHOICE: "SINGLE_CHOICE",
  "TRẮC NGHIỆM": "SINGLE_CHOICE",
  MULTIPLE_CHOICE: "MULTIPLE_CHOICE",
  "NHIỀU ĐÁP ÁN": "MULTIPLE_CHOICE",
  TRUE_FALSE: "TRUE_FALSE",
  "ĐÚNG SAI": "TRUE_FALSE",
  SHORT_ANSWER: "SHORT_ANSWER",
  "TRẢ LỜI NGẮN": "SHORT_ANSWER",
  FILL_IN_BLANK: "FILL_IN_BLANK",
  "ĐIỀN KHUYẾT": "FILL_IN_BLANK",
  MATCHING: "MATCHING",
  "GHÉP ĐÔI": "MATCHING",
  ESSAY: "ESSAY",
  "TỰ LUẬN": "ESSAY",
};

export async function parseAndValidateQuestionRows(
  rows: Record<string, unknown>[]
): Promise<ParsedImportQuestion[]> {
  const subjects = await query<{ id: string; slug: string; name: string }>(
    `SELECT id, slug, name FROM subjects`
  );
  const bySlug = new Map(subjects.map((s) => [s.slug.toLowerCase(), s]));
  const byName = new Map(subjects.map((s) => [s.name.toLowerCase(), s]));

  return rows.map((rawRow, idx) => {
    const str = (k: string) => String(rawRow[k] ?? "").trim();
    const rowNumber = idx + 2; // Excel row accounting for header
    const errors: string[] = [];

    const subjectInput = str("subject_slug") || str("subject") || str("mon_hoc");
    const matchedSubject =
      bySlug.get(subjectInput.toLowerCase()) || byName.get(subjectInput.toLowerCase());
    if (!matchedSubject) {
      errors.push(`Môn học "${subjectInput || "(trống)"}" không tồn tại.`);
    }

    const rawType = (str("question_type") || str("dang_cau_hoi") || "SINGLE_CHOICE").toUpperCase();
    const questionType = TYPE_ALIASES[rawType];
    if (!questionType || !VALID_TYPES.has(questionType)) {
      errors.push(`Dạng câu hỏi "${rawType}" không hợp lệ.`);
    }

    const rawDiff = (str("difficulty") || str("muc_do") || "RECOGNITION").toUpperCase();
    const difficulty = DIFF_ALIASES[rawDiff];
    if (!difficulty || !VALID_DIFFS.has(difficulty)) {
      errors.push(`Mức độ "${rawDiff}" không hợp lệ.`);
    }

    const content = str("content") || str("noi_dung");
    if (!content) {
      errors.push("Thiếu nội dung câu hỏi.");
    }

    const grade = str("grade") || str("khoi") || "12";
    const chapter = str("chapter") || str("chuong");
    const topic = str("topic") || str("chu_de");
    const explanation = str("explanation") || str("loi_giai") || null;

    const pointsRaw = Number(str("points") || str("diem") || "1");
    const defaultPoints = Number.isFinite(pointsRaw) && pointsRaw > 0 ? pointsRaw : 1;
    if (!Number.isFinite(pointsRaw) || pointsRaw <= 0) {
      errors.push("Điểm số phải là số dương.");
    }

    let options: QuestionOptions = null;
    let correctAnswer: CorrectAnswer = null;
    let gradingConfig: GradingConfig | null = null;

    const optA = str("option_a");
    const optB = str("option_b");
    const optC = str("option_c");
    const optD = str("option_d");
    const rawCorrect = str("correct_answer") || str("dap_an");

    if (questionType === "SINGLE_CHOICE") {
      const list: ChoiceOption[] = [];
      if (optA) list.push({ id: "A", label: "A", text: optA });
      if (optB) list.push({ id: "B", label: "B", text: optB });
      if (optC) list.push({ id: "C", label: "C", text: optC });
      if (optD) list.push({ id: "D", label: "D", text: optD });
      options = list;
      if (list.length < 2) {
        errors.push("Câu trắc nghiệm phải có ít nhất 2 phương án (option_a, option_b).");
      }
      const key = rawCorrect.toUpperCase();
      if (!key || !list.some((o) => o.id === key)) {
        errors.push(`Đáp án chuẩn "${rawCorrect || "(trống)"}" không khớp A/B/C/D.`);
      } else {
        correctAnswer = key;
      }
    } else if (questionType === "MULTIPLE_CHOICE") {
      const list: ChoiceOption[] = [];
      if (optA) list.push({ id: "A", label: "A", text: optA });
      if (optB) list.push({ id: "B", label: "B", text: optB });
      if (optC) list.push({ id: "C", label: "C", text: optC });
      if (optD) list.push({ id: "D", label: "D", text: optD });
      options = list;
      const keys = rawCorrect
        .split(/[,;|]/)
        .map((k) => k.trim().toUpperCase())
        .filter(Boolean);
      if (keys.length === 0 || keys.some((k) => !list.some((o) => o.id === k))) {
        errors.push(`Đáp án nhiều lựa chọn "${rawCorrect || "(trống)"}" không hợp lệ.`);
      } else {
        correctAnswer = keys;
      }
    } else if (questionType === "TRUE_FALSE") {
      const stList: TrueFalseStatement[] = [];
      if (optA) stList.push({ id: "a", label: "a", text: optA });
      if (optB) stList.push({ id: "b", label: "b", text: optB });
      if (optC) stList.push({ id: "c", label: "c", text: optC });
      if (optD) stList.push({ id: "d", label: "d", text: optD });
      options = stList;
      if (stList.length === 0) {
        errors.push("Câu Đúng/Sai phải có ít nhất 1 ý (option_a...).");
      }
      // Accept format: "a:true,b:false,c:true,d:false" or "T,F,T,F" or "D,S,D,S"
      const map: Record<string, boolean> = {};
      if (rawCorrect.includes(":")) {
        for (const part of rawCorrect.split(/[,;]/)) {
          const [k, v] = part.split(":").map((x) => x.trim().toLowerCase());
          if (k && (v === "true" || v === "d" || v === "đ" || v === "1" || v === "t")) {
            map[k] = true;
          } else if (k && (v === "false" || v === "s" || v === "0" || v === "f")) {
            map[k] = false;
          }
        }
      } else {
        const vals = rawCorrect.split(/[,;|]/).map((x) => x.trim().toLowerCase());
        stList.forEach((st, i) => {
          const v = vals[i];
          if (v === "true" || v === "d" || v === "đ" || v === "1" || v === "t") map[st.id] = true;
          if (v === "false" || v === "s" || v === "0" || v === "f") map[st.id] = false;
        });
      }
      if (Object.keys(map).length !== stList.length) {
        errors.push("Đáp án Đúng/Sai thiếu giá trị cho các ý (vd: a:true,b:false,c:true,d:false).");
      } else {
        correctAnswer = map;
        gradingConfig = { mode: "VIETNAM_STANDARD" };
      }
    } else if (questionType === "SHORT_ANSWER") {
      if (!rawCorrect) {
        errors.push("Câu trả lời ngắn thiếu đáp án chuẩn.");
      } else {
        correctAnswer = rawCorrect.split("|").map((s) => s.trim()).filter(Boolean);
        const tol = str("tolerance");
        if (tol && Number.isFinite(Number(tol))) {
          gradingConfig = { isNumeric: true, tolerance: Number(tol) };
        }
      }
    } else if (questionType === "FILL_IN_BLANK") {
      // JSON or "1:ans1|2:ans2"
      try {
        const parsed = JSON.parse(rawCorrect);
        correctAnswer = parsed;
      } catch {
        const map: Record<string, string[]> = {};
        for (const part of rawCorrect.split("|")) {
          const [k, v] = part.split(":");
          if (k && v) {
            map[k.trim()] = v.split(";").map((x) => x.trim()).filter(Boolean);
          }
        }
        if (Object.keys(map).length === 0 && rawCorrect) {
          map["1"] = [rawCorrect];
        }
        if (Object.keys(map).length === 0) {
          errors.push("Câu điền khuyết thiếu đáp án (vd: 1:đáp án 1|2:đáp án 2).");
        } else {
          correctAnswer = map;
        }
      }
      options = { blankIds: Object.keys((correctAnswer as Record<string, unknown>) ?? { "1": [] }) };
    } else if (questionType === "MATCHING") {
      try {
        options = JSON.parse(optA || "{}");
        correctAnswer = JSON.parse(rawCorrect || "{}");
      } catch {
        errors.push("Câu ghép đôi nhập hàng loạt yêu cầu JSON hợp lệ ở option_a và correct_answer.");
      }
    } else if (questionType === "ESSAY") {
      correctAnswer = null;
      gradingConfig = { rubric: rawCorrect || "Chấm tự luận thủ công" };
    }

    const stringRaw: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawRow)) {
      stringRaw[k] = String(v ?? "");
    }

    return {
      rowNumber,
      subjectSlug: matchedSubject?.slug ?? subjectInput,
      subjectId: matchedSubject?.id ?? null,
      grade,
      chapter,
      topic,
      questionType: questionType ?? "SINGLE_CHOICE",
      difficulty: difficulty ?? "RECOGNITION",
      content,
      options,
      correctAnswer,
      gradingConfig,
      explanation,
      defaultPoints,
      errors,
      raw: stringRaw,
    };
  });
}

export async function parseQuestionFileBuffer(
  buffer: Buffer,
  filename: string
): Promise<ParsedImportQuestion[]> {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".json")) {
    const text = buffer.toString("utf-8");
    const parsed = JSON.parse(text);
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : [];
    return parseAndValidateQuestionRows(list);
  }

  const wb = XLSX.read(buffer, { type: "buffer" });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const sheet = wb.Sheets[firstSheet];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  return parseAndValidateQuestionRows(rows);
}

export function buildQuestionTemplateRows(): Record<string, unknown>[] {
  return [
    {
      subject_slug: "toan-hoc",
      grade: "12",
      chapter: "Chương 1: Ứng dụng đạo hàm",
      topic: "Cực trị hàm số",
      question_type: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      content: "Cho hàm số $y = x^3 - 3x + 2$. Số điểm cực trị của hàm số là bao nhiêu?",
      option_a: "0",
      option_b: "1",
      option_c: "2",
      option_d: "3",
      correct_answer: "C",
      points: 0.25,
      tolerance: "",
      explanation: "Ta có $y' = 3x^2 - 3 = 0 \\Leftrightarrow x = \\pm 1$, có 2 nghiệm phân biệt nên có 2 điểm cực trị.",
    },
    {
      subject_slug: "vat-li",
      grade: "12",
      chapter: "Chương 1: Dao động cơ",
      topic: "Con lắc lò xo",
      question_type: "SHORT_ANSWER",
      difficulty: "APPLICATION",
      content: "Một vật dao động điều hòa với chu kì $T = 0,5\\text{ s}$. Tính tần số $f$ (Hz) của dao động.",
      option_a: "",
      option_b: "",
      option_c: "",
      option_d: "",
      correct_answer: "2",
      points: 0.5,
      tolerance: "0.01",
      explanation: "$f = \\frac{1}{T} = \\frac{1}{0,5} = 2\\text{ Hz}$.",
    },
    {
      subject_slug: "hoa-hoc",
      grade: "12",
      chapter: "Chương 1: Ester - Lipid",
      topic: "Phản ứng thủy phân",
      question_type: "TRUE_FALSE",
      difficulty: "COMPREHENSION",
      content: "Xét các nhận định sau về ethyl acetate ($CH_3COOC_2H_5$):",
      option_a: "Công thức phân tử của ethyl acetate là $C_4H_8O_2$.",
      option_b: "Ethyl acetate tan vô hạn trong nước ở điều kiện thường.",
      option_c: "Thủy phân ethyl acetate trong dung dịch NaOH thu được sodium acetate.",
      option_d: "Ethyl acetate có mùi thơm đặc trưng của hoa quả chín.",
      correct_answer: "a:true,b:false,c:true,d:true",
      points: 1,
      tolerance: "",
      explanation: "Ester ít tan trong nước và nhẹ hơn nước nên ý b sai.",
    },
  ];
}

export function buildQuestionTemplateBuffer(format: "xlsx" | "csv" | "json"): Buffer {
  const sampleRows = buildQuestionTemplateRows();
  if (format === "json") {
    return Buffer.from(JSON.stringify(sampleRows, null, 2), "utf-8");
  }
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "MauCauHoi");
  if (format === "csv") {
    const csv = XLSX.utils.sheet_to_csv(ws);
    return Buffer.from("\uFEFF" + csv, "utf-8");
  }
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}
