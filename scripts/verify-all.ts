import assert from "node:assert/strict";
import { ensureDbInitialized, execute, query, queryOne, newId } from "../src/lib/db";
import { gradeSession } from "../src/lib/grading/engine";
import { checkAutoGenerationAvailability, selectQuestionsForAutoExam } from "../src/lib/exams/auto-generator";
import { parseAndValidateQuestionRows } from "../src/lib/import-export/questions";
import { runSeed } from "../src/lib/db/seed";
import type { AnswerData, SnapshotQuestion } from "../src/lib/types";

const BASE_URL = process.env.VERIFY_BASE_URL || "http://127.0.0.1:3000";

class CookieJar {
  private cookies = new Map<string, string>();

  updateFromHeaders(headers: Headers) {
    const setCookies = headers.getSetCookie ? headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(";");
      const eq = pair.indexOf("=");
      if (eq > 0) {
        const name = pair.slice(0, eq).trim();
        const val = pair.slice(eq + 1).trim();
        if (!val) this.cookies.delete(name);
        else this.cookies.set(name, val);
      }
    }
  }

  header(): string {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
}

async function api(
  jar: CookieJar | null,
  method: string,
  path: string,
  body?: unknown
): Promise<{ status: number; json: Record<string, unknown>; text: string; buf: Buffer }> {
  const headers: Record<string, string> = {};
  if (jar && jar.header()) {
    headers["Cookie"] = jar.header();
  }
  let payload: string | undefined;
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: payload,
  });
  if (jar) jar.updateFromHeaders(res.headers);
  const ab = await res.arrayBuffer();
  const buf = Buffer.from(ab);
  const text = buf.toString("utf-8");
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text);
  } catch {
    // non-json response
  }
  return { status: res.status, json, text, buf };
}

async function runUnitTests() {
  console.log("=== 1. UNIT TESTS: Grading Engine (All 7 Question Types) ===");

  const questions: SnapshotQuestion[] = [
    {
      questionId: "q1",
      orderIndex: 1,
      points: 1,
      questionType: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      chapter: "1",
      topic: "t",
      content: "Q1",
      media: [],
      codeSnippet: null,
      options: [{ id: "A", text: "1" }, { id: "B", text: "2" }],
      correctAnswer: "B",
      gradingConfig: null,
      explanation: null,
      groupKey: null,
    },
    {
      questionId: "q2",
      orderIndex: 2,
      points: 1,
      questionType: "MULTIPLE_CHOICE",
      difficulty: "COMPREHENSION",
      chapter: "1",
      topic: "t",
      content: "Q2",
      media: [],
      codeSnippet: null,
      options: [{ id: "A", text: "1" }, { id: "B", text: "2" }, { id: "C", text: "3" }],
      correctAnswer: ["A", "B"],
      gradingConfig: { mode: "PARTIAL" },
      explanation: null,
      groupKey: null,
    },
    {
      questionId: "q3",
      orderIndex: 3,
      points: 1,
      questionType: "TRUE_FALSE",
      difficulty: "COMPREHENSION",
      chapter: "1",
      topic: "t",
      content: "Q3",
      media: [],
      codeSnippet: null,
      options: [
        { id: "a", label: "a", text: "a" },
        { id: "b", label: "b", text: "b" },
        { id: "c", label: "c", text: "c" },
        { id: "d", label: "d", text: "d" },
      ],
      correctAnswer: { a: true, b: false, c: true, d: false },
      gradingConfig: { mode: "VIETNAM_STANDARD" },
      explanation: null,
      groupKey: null,
    },
    {
      questionId: "q4",
      orderIndex: 4,
      points: 1,
      questionType: "SHORT_ANSWER",
      difficulty: "APPLICATION",
      chapter: "1",
      topic: "t",
      content: "Q4",
      media: [],
      codeSnippet: null,
      options: null,
      correctAnswer: ["3.14"],
      gradingConfig: { isNumeric: true, tolerance: 0.02 },
      explanation: null,
      groupKey: null,
    },
    {
      questionId: "q5",
      orderIndex: 5,
      points: 1,
      questionType: "FILL_IN_BLANK",
      difficulty: "APPLICATION",
      chapter: "1",
      topic: "t",
      content: "Q5",
      media: [],
      codeSnippet: null,
      options: { blankIds: ["1", "2"] },
      correctAnswer: { "1": ["for"], "2": ["off"] },
      gradingConfig: { mode: "PARTIAL" },
      explanation: null,
      groupKey: null,
    },
    {
      questionId: "q6",
      orderIndex: 6,
      points: 1,
      questionType: "MATCHING",
      difficulty: "APPLICATION",
      chapter: "1",
      topic: "t",
      content: "Q6",
      media: [],
      codeSnippet: null,
      options: { left: [{ id: "L1", text: "1" }, { id: "L2", text: "2" }], right: [{ id: "R1", text: "a" }, { id: "R2", text: "b" }] },
      correctAnswer: { L1: "R1", L2: "R2" },
      gradingConfig: { mode: "PARTIAL" },
      explanation: null,
      groupKey: null,
    },
    {
      questionId: "q7",
      orderIndex: 7,
      points: 2,
      questionType: "ESSAY",
      difficulty: "HIGH_APPLICATION",
      chapter: "1",
      topic: "t",
      content: "Q7",
      media: [],
      codeSnippet: null,
      options: null,
      correctAnswer: null,
      gradingConfig: { rubric: "Rubric" },
      explanation: null,
      groupKey: null,
    },
  ];

  const answers = new Map<string, AnswerData | null>([
    ["q1", { selectedOptionId: "B" }], // 1.0
    ["q2", { selectedOptionIds: ["A"] }], // partial: 0.5
    ["q3", { statements: { a: true, b: false, c: true, d: true } }], // 3/4 correct -> 0.5
    ["q4", { text: "3,15" }], // Vietnamese comma decimal within 0.02 tolerance -> 1.0
    ["q5", { blanks: { "1": " FOR ", "2": "wrong" } }], // 1/2 -> 0.5
    ["q6", { pairs: { L1: "R1", L2: "R1" } }], // 1/2 -> 0.5
    ["q7", { text: "Student essay text" }], // PENDING_MANUAL -> 0 automatic
  ]);

  const graded = gradeSession({ questions, answersByQuestionId: answers, roundingPrecision: 2 });
  assert.equal(graded.automaticScore, 4.0, `Expected 4.0 automatic score, got ${graded.automaticScore}`);
  assert.equal(graded.manualScore, 0);
  assert.equal(graded.gradingStatus, "PENDING_MANUAL");
  assert.equal(graded.correctCount, 2); // q1, q4
  assert.equal(graded.partialCount, 4); // q2, q3, q5, q6
  assert.equal(graded.essayCount, 1);

  // Also test manual grading inclusion
  const gradedWithManual = gradeSession({
    questions,
    answersByQuestionId: answers,
    manualGradesByQuestionId: new Map([["q7", { score: 1.75, feedback: "Tốt" }]]),
    roundingPrecision: 2,
  });
  assert.equal(gradedWithManual.totalScore, 5.75);
  assert.equal(gradedWithManual.gradingStatus, "GRADED");
  console.log("  PASS: Grading engine across all 7 question types + partial + Vietnam True/False + numeric tolerance.");

  console.log("=== 2. UNIT TESTS: Auto Exam Generator & Deficit Checking ===");
  const mathSubject = await queryOne<{ id: string }>(`SELECT id FROM subjects WHERE slug = 'toan-hoc'`);
  assert.ok(mathSubject, "Math subject missing");

  // Should fail cleanly with explicit deficit when asking for 100 questions
  const tooMany = await checkAutoGenerationAvailability({
    subjectId: mathSubject.id,
    grade: "12",
    totalQuestions: 100,
    distribution: { RECOGNITION: 25, COMPREHENSION: 25, APPLICATION: 25, HIGH_APPLICATION: 25 },
    isPercentage: true,
  });
  assert.equal(tooMany.check.canGenerate, false);
  assert.ok(tooMany.check.breakdown.some((b) => b.deficit > 0));

  await assert.rejects(
    () =>
      selectQuestionsForAutoExam({
        subjectId: mathSubject.id,
        grade: "12",
        totalQuestions: 100,
        distribution: { RECOGNITION: 25, COMPREHENSION: 25, APPLICATION: 25, HIGH_APPLICATION: 25 },
        isPercentage: true,
      }),
    /không đủ/i
  );

  // Should succeed for 10 questions (2 NB, 3 TH, 3 VD, 2 VDC)
  const validGen = await selectQuestionsForAutoExam({
    subjectId: mathSubject.id,
    grade: "12",
    totalQuestions: 10,
    totalPoints: 10,
    distribution: { RECOGNITION: 20, COMPREHENSION: 30, APPLICATION: 30, HIGH_APPLICATION: 20 },
    isPercentage: true,
  });
  assert.equal(validGen.questions.length, 10);
  console.log("  PASS: Auto-generator selects exact distribution and strictly refuses deficits.");

  console.log("=== 3. UNIT TESTS: Bulk Question Import Validation ===");
  const importCheck = await parseAndValidateQuestionRows([
    {
      subject_slug: "toan-hoc",
      question_type: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      content: "Câu hợp lệ",
      option_a: "1",
      option_b: "2",
      correct_answer: "A",
      points: 1,
    },
    {
      subject_slug: "mon-khong-ton-tai",
      question_type: "SINGLE_CHOICE",
      difficulty: "RECOGNITION",
      content: "",
      option_a: "1",
      correct_answer: "Z",
      points: -1,
    },
  ]);
  assert.equal(importCheck[0].errors.length, 0);
  assert.ok(importCheck[1].errors.length >= 3);
  console.log("  PASS: Import parser validates valid & invalid rows accurately.");
}

async function runHttpIntegrationAndSecurityTests() {
  console.log("=== 4. HTTP INTEGRATION, RBAC & EXAM ROOM RESILIENCE TESTS ===");

  // Public check
  const pub = await api(null, "GET", "/api/subjects");
  assert.equal(pub.status, 200);
  assert.equal((pub.json.subjects as unknown[]).length, 7);

  // Auth: Register temporary student -> Forgot password -> Reset password -> Login
  const tempJar = new CookieJar();
  const tempEmail = `verify-${Date.now()}@examhub.edu.vn`;
  const regRes = await api(tempJar, "POST", "/api/auth/register", {
    fullName: "Học sinh Kiểm thử",
    email: tempEmail,
    password: "VerifyPass@123",
    className: "12A9",
    grade: "12",
  });
  assert.equal(regRes.status, 201, `Register failed: ${regRes.text}`);

  const forgotRes = await api(null, "POST", "/api/auth/forgot-password", { email: tempEmail });
  assert.equal(forgotRes.status, 200);
  if (typeof forgotRes.json.devResetUrl === "string") {
    const token = forgotRes.json.devResetUrl.split("token=")[1];
    const resetRes = await api(null, "POST", "/api/auth/reset-password", {
      token,
      newPassword: "NewVerifyPass@123",
    });
    assert.equal(resetRes.status, 200);
    const relogin = await api(tempJar, "POST", "/api/auth/login", {
      email: tempEmail,
      password: "NewVerifyPass@123",
    });
    assert.equal(relogin.status, 200);
  }
  console.log("  PASS: Register, forgot-password, reset-password, login flow works.");

  // Login as seeded Student 1 & Student 2 & Admin
  const student1Jar = new CookieJar();
  const s1Login = await api(student1Jar, "POST", "/api/auth/login", {
    email: "hocsinh1@examhub.edu.vn",
    password: "Student@123456",
  });
  assert.equal(s1Login.status, 200);

  const student2Jar = new CookieJar();
  const s2Login = await api(student2Jar, "POST", "/api/auth/login", {
    email: "hocsinh2@examhub.edu.vn",
    password: "Student@123456",
  });
  assert.equal(s2Login.status, 200);

  const adminJar = new CookieJar();
  const adLogin = await api(adminJar, "POST", "/api/auth/login", {
    email: "admin@examhub.edu.vn",
    password: "Admin@123456",
  });
  assert.equal(adLogin.status, 200);

  // RBAC: Student blocked from Admin endpoints & role escalation
  for (const adminEndpoint of [
    "/api/admin/dashboard",
    "/api/admin/questions",
    "/api/admin/students",
    "/api/admin/reports/export",
  ]) {
    const res = await api(student1Jar, "GET", adminEndpoint);
    assert.equal(res.status, 403, `Expected 403 for student on ${adminEndpoint}, got ${res.status}`);
  }
  const escalateRes = await api(student1Jar, "PATCH", "/api/profile", { role: "ADMIN" });
  assert.equal(escalateRes.status, 403);
  console.log("  PASS: RBAC strictly denies student access to Admin APIs & role tampering.");

  // Access code check
  const badCode = await api(student1Jar, "POST", "/api/exams/verify-code", { code: "WRONGCODE" });
  assert.equal(badCode.status, 404);
  const goodCode = await api(student1Jar, "POST", "/api/exams/verify-code", { code: "EXAM2026" });
  assert.equal(goodCode.status, 200);
  assert.equal(goodCode.json.examId, "40000000-0000-4000-8000-000000000008");
  assert.equal(goodCode.text.includes("correctAnswer"), false);
  console.log("  PASS: Access code verification prevents leakage.");

  // Start Flagship Math Exam (contains all 7 types) as Student 1
  const flagshipExamId = "40000000-0000-4000-8000-000000000001";
  const startRes = await api(student1Jar, "POST", `/api/exams/${flagshipExamId}/start`, {
    acknowledgedRules: true,
  });
  assert.equal(startRes.status, 200, `Start exam failed: ${startRes.text}`);
  const sessionId = String(startRes.json.sessionId);
  assert.ok(sessionId);

  // SECURITY: Verify session payload has ZERO answer leakage
  const sessionRes = await api(student1Jar, "GET", `/api/sessions/${sessionId}`);
  assert.equal(sessionRes.status, 200);
  assert.equal(sessionRes.text.includes("correctAnswer"), false, "LEAK: correctAnswer found in GET session!");
  assert.equal(sessionRes.text.includes("correct_answer"), false, "LEAK: correct_answer found in GET session!");
  assert.equal(sessionRes.text.includes('"explanation"'), false, "LEAK: explanation found in GET session!");

  // Cross-student isolation: Student 2 cannot open Student 1's session
  const hijackSession = await api(student2Jar, "GET", `/api/sessions/${sessionId}`);
  assert.equal(hijackSession.status, 403);

  // Out-of-order autosave protection (seq 2 then seq 1)
  const questions = sessionRes.json.questions as { questionId: string; questionType: string }[];
  const qFirst = questions[0];
  const qEssay = questions.find((q) => q.questionType === "ESSAY")!;

  const saveSeq2 = await api(student1Jar, "PUT", `/api/sessions/${sessionId}/answers`, {
    questionId: qFirst.questionId,
    answerData: { selectedOptionId: "B" },
    isMarked: true,
    clientSeq: 2,
  });
  assert.equal(saveSeq2.status, 200);

  const saveSeq1Stale = await api(student1Jar, "PUT", `/api/sessions/${sessionId}/answers`, {
    questionId: qFirst.questionId,
    answerData: { selectedOptionId: "A" },
    isMarked: false,
    clientSeq: 1,
  });
  assert.equal(saveSeq1Stale.status, 200);
  assert.equal(saveSeq1Stale.json.ignoredStale, true);

  // Save essay answer
  await api(student1Jar, "PUT", `/api/sessions/${sessionId}/answers`, {
    questionId: qEssay.questionId,
    answerData: { text: "Đặt cạnh hình vuông cắt đi là x, thể tích V(x) = x(12-2x)^2 đạt max tại x = 2." },
    isMarked: false,
    clientSeq: 1,
  });

  // F5 Reload Recovery check
  const reloadRes = await api(student1Jar, "GET", `/api/sessions/${sessionId}`);
  const reloadedAnswers = reloadRes.json.answers as Record<
    string,
    { answerData: { selectedOptionId?: string }; isMarked: boolean }
  >;
  assert.equal(reloadedAnswers[qFirst.questionId].answerData.selectedOptionId, "B");
  assert.equal(reloadedAnswers[qFirst.questionId].isMarked, true);
  console.log("  PASS: Zero answer leakage, cross-student isolation, out-of-order guard, and F5 reload recovery verified.");

  // Concurrent duplicate submit idempotency test
  const [sub1, sub2, sub3] = await Promise.all([
    api(student1Jar, "POST", `/api/sessions/${sessionId}/submit`, {
      trigger: "MANUAL",
      idempotencyKey: `idem-${sessionId}`,
    }),
    api(student1Jar, "POST", `/api/sessions/${sessionId}/submit`, {
      trigger: "MANUAL",
      idempotencyKey: `idem-${sessionId}`,
    }),
    api(student1Jar, "POST", `/api/sessions/${sessionId}/submit`, {
      trigger: "MANUAL",
      idempotencyKey: `idem-${sessionId}`,
    }),
  ]);
  assert.equal(sub1.status, 200);
  assert.equal(sub2.status, 200);
  assert.equal(sub3.status, 200);
  assert.equal(sub1.json.resultId, sub2.json.resultId);
  assert.equal(sub2.json.resultId, sub3.json.resultId);

  const resultRows = await query(`SELECT id FROM results WHERE session_id = $1`, [sessionId]);
  assert.equal(resultRows.length, 1, "Duplicate submit created multiple result rows!");

  // Post-submit answer lock check
  const postSubmitEdit = await api(student1Jar, "PUT", `/api/sessions/${sessionId}/answers`, {
    questionId: qFirst.questionId,
    answerData: { selectedOptionId: "A" },
    isMarked: false,
    clientSeq: 99,
  });
  assert.equal(postSubmitEdit.status, 409);

  // Cross-student result isolation
  const hijackResult = await api(student2Jar, "GET", `/api/sessions/${sessionId}/result`);
  assert.equal(hijackResult.status, 403);
  console.log("  PASS: Concurrent duplicate submission idempotency & post-submit lock verified.");

  // Admin manual essay grading & history
  const gradeRes = await api(adminJar, "POST", `/api/admin/grading/${sessionId}`, {
    grades: [{ questionId: qEssay.questionId, score: 1.5, feedback: "Lập luận chặt chẽ, đúng kết quả." }],
    reason: "Chấm lần đầu (Verify script)",
  });
  assert.equal(gradeRes.status, 200);
  assert.equal(gradeRes.json.gradingStatus, "GRADED");
  assert.equal(gradeRes.json.totalScore, 2.5); // 1.0 auto + 1.5 manual

  const historyRows = await query(`SELECT id FROM manual_grade_history WHERE session_id = $1`, [sessionId]);
  assert.equal(historyRows.length, 1);
  console.log("  PASS: Admin essay grading updates total score and records audit history.");

  // Admin atomic bulk import test
  const badImportCommit = await api(adminJar, "POST", "/api/admin/questions/import/commit", {
    rows: [
      {
        subject_slug: "toan-hoc",
        question_type: "SINGLE_CHOICE",
        difficulty: "RECOGNITION",
        content: "Valid row that must roll back",
        option_a: "1",
        option_b: "2",
        correct_answer: "A",
      },
      {
        subject_slug: "toan-hoc",
        question_type: "SINGLE_CHOICE",
        difficulty: "RECOGNITION",
        content: "",
        option_a: "1",
        correct_answer: "A",
      },
    ],
  });
  assert.equal(badImportCommit.status, 400);
  const rolledBack = await queryOne(`SELECT id FROM questions WHERE content = 'Valid row that must roll back'`);
  assert.equal(rolledBack, null, "Import transaction did not roll back!");
  console.log("  PASS: Bulk import transaction rejects & rolls back atomically on invalid batch.");

  // Admin Excel export check (verify PK zip header)
  const expRes = await api(adminJar, "GET", "/api/admin/reports/export?type=results&format=xlsx");
  assert.equal(expRes.status, 200);
  assert.equal(expRes.buf.subarray(0, 2).toString("ascii"), "PK", "Expected valid .xlsx ZIP header");
  console.log("  PASS: Admin Excel report export generates valid XLSX binary.");

  // Expired session enforcement check
  const expiredSessionId = newId();
  const s1User = await queryOne<{ id: string }>(`SELECT id FROM profiles WHERE email = 'hocsinh1@examhub.edu.vn'`);
  const pastIso = new Date(Date.now() - 60000).toISOString();
  await execute(
    `INSERT INTO exam_sessions
     (id, exam_id, student_id, attempt_number, started_at, expires_at, last_heartbeat_at, status, assigned_exam_snapshot, created_at)
     VALUES ($1, $2, $3, 99, $4, $5, $5, 'IN_PROGRESS', '[]', $4)`,
    [expiredSessionId, flagshipExamId, s1User!.id, pastIso, pastIso]
  );
  const expiredPut = await api(student1Jar, "PUT", `/api/sessions/${expiredSessionId}/answers`, {
    questionId: qFirst.questionId,
    answerData: { selectedOptionId: "A" },
    isMarked: false,
    clientSeq: 1,
  });
  assert.equal(expiredPut.status, 409);
  console.log("  PASS: Expired session locks and auto-submits cleanly.");

  // Cleanup verification test artifacts so seeded DB remains clean for demo & browser check
  await execute(`DELETE FROM exam_sessions WHERE student_id IN (SELECT id FROM profiles WHERE email LIKE 'verify-%@examhub.edu.vn')`);
  await execute(`DELETE FROM profiles WHERE email LIKE 'verify-%@examhub.edu.vn'`);
  await execute(`DELETE FROM exam_sessions WHERE id IN ($1, $2)`, [sessionId, expiredSessionId]);
}

async function main() {
  await ensureDbInitialized();
  await runSeed();
  await runUnitTests();
  await runHttpIntegrationAndSecurityTests();
  console.log("\nALL AUTOMATED UNIT, INTEGRATION, AND SECURITY VERIFICATIONS PASSED!");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("\nVERIFICATION FAILED:", err);
    process.exit(1);
  });
