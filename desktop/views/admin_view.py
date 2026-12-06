from __future__ import annotations

import re
from typing import Any

from PyQt6.QtCore import Qt, QUrl, pyqtSignal
from PyQt6.QtGui import QDesktopServices
from PyQt6.QtWidgets import (
    QComboBox,
    QDialog,
    QFrame,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QMessageBox,
    QPushButton,
    QScrollArea,
    QVBoxLayout,
    QWidget,
)

from desktop.api_client import ApiError, ExamHubApiClient
from desktop.config import DIFFICULTY_LABELS, EXAM_STATUS_LABELS, QUESTION_TYPE_LABELS, format_datetime_vi
from desktop.math_format import match_vi
from desktop.widgets.svg_badge import PillLabel, h_divider, status_pill_tone
from desktop.workers import run_async


def _strip_html(raw: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", raw)).strip()


class CreateStudentDialog(QDialog):
    """Soft UI Pastel dialog to add a new student account."""

    def __init__(self, api_client: ExamHubApiClient, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.api_client = api_client
        self.created = False
        self.setWindowTitle("Thêm học sinh mới — ExamHub Admin")
        self.setModal(True)
        self.setFixedWidth(430)
        self.setStyleSheet("QDialog { background-color: #FFF9F5; }")

        root = QVBoxLayout(self)
        root.setContentsMargins(24, 22, 24, 22)
        root.setSpacing(12)

        title = QLabel("Thêm tài khoản học sinh")
        title.setStyleSheet("font-size: 17px; font-weight: 800; color: #303247;")
        root.addWidget(title)

        self.err_lbl = QLabel("")
        self.err_lbl.setWordWrap(True)
        self.err_lbl.setStyleSheet(
            "background-color: #FFE1EC; border: 1.5px solid #F8C6D8; color: #9E2F5A; "
            "border-radius: 10px; padding: 8px 10px; font-size: 12px; font-weight: 600;"
        )
        self.err_lbl.hide()
        root.addWidget(self.err_lbl)

        self.name_input = self._field(root, "Họ và tên *", "Nguyễn Văn A")
        self.email_input = self._field(root, "Tài khoản / Email *", "vd: hs12a1 hoặc email@...")
        self.code_input = self._field(root, "Mã học sinh (tùy chọn)", "Để trống tự sinh mã")

        row = QHBoxLayout()
        row.setSpacing(10)
        c1 = QVBoxLayout()
        c1.setSpacing(4)
        l1 = QLabel("Lớp")
        l1.setStyleSheet("font-size: 12px; font-weight: 700; color: #303247;")
        self.class_input = QLineEdit()
        self.class_input.setPlaceholderText("12A1")
        c1.addWidget(l1)
        c1.addWidget(self.class_input)
        row.addLayout(c1, 1)

        c2 = QVBoxLayout()
        c2.setSpacing(4)
        l2 = QLabel("Khối")
        l2.setStyleSheet("font-size: 12px; font-weight: 700; color: #303247;")
        self.grade_combo = QComboBox()
        self.grade_combo.addItems(["10", "11", "12"])
        self.grade_combo.setCurrentText("12")
        c2.addWidget(l2)
        c2.addWidget(self.grade_combo)
        row.addLayout(c2)
        root.addLayout(row)

        self.pw_input = self._field(root, "Mật khẩu * (tối thiểu 6 ký tự)", "••••••")
        self.pw_input.setEchoMode(QLineEdit.EchoMode.Password)

        btns = QHBoxLayout()
        btns.setSpacing(10)
        cancel_btn = QPushButton("Hủy")
        cancel_btn.setObjectName("SecondaryButton")
        cancel_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        cancel_btn.clicked.connect(self.reject)
        self.save_btn = QPushButton("Tạo học sinh")
        self.save_btn.setObjectName("PrimaryButton")
        self.save_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.save_btn.clicked.connect(self._submit)
        btns.addWidget(cancel_btn)
        btns.addWidget(self.save_btn, 1)
        root.addLayout(btns)

    def _field(self, parent_layout: QVBoxLayout, label: str, placeholder: str) -> QLineEdit:
        lbl = QLabel(label)
        lbl.setStyleSheet("font-size: 12px; font-weight: 700; color: #303247;")
        inp = QLineEdit()
        inp.setPlaceholderText(placeholder)
        inp.setMinimumHeight(36)
        parent_layout.addWidget(lbl)
        parent_layout.addWidget(inp)
        return inp

    def _submit(self) -> None:
        full_name = self.name_input.text().strip()
        email = self.email_input.text().strip()
        pw = self.pw_input.text()
        if len(full_name) < 2 or len(email) < 2 or len(pw) < 6:
            self.err_lbl.setText("Vui lòng nhập đầy đủ Họ tên, Tài khoản (>= 2 ký tự) và Mật khẩu (>= 6 ký tự).")
            self.err_lbl.show()
            return

        self.err_lbl.hide()
        self.save_btn.setEnabled(False)
        self.save_btn.setText("Đang tạo...")
        payload = {
            "fullName": full_name,
            "email": email,
            "studentCode": self.code_input.text().strip() or None,
            "className": self.class_input.text().strip(),
            "grade": self.grade_combo.currentText(),
            "password": pw,
        }

        def _ok(_res: dict[str, Any]) -> None:
            self.created = True
            self.accept()

        def _err(exc: Exception) -> None:
            self.save_btn.setEnabled(True)
            self.save_btn.setText("Tạo học sinh")
            msg = exc.message if isinstance(exc, ApiError) else str(exc)
            self.err_lbl.setText(msg)
            self.err_lbl.show()

        run_async(lambda: self.api_client.create_admin_student(payload), on_success=_ok, on_error=_err, parent_guard=self)


class AdminView(QWidget):
    """Soft UI Pastel Admin Portal inside ExamHub Studio."""

    result_requested = pyqtSignal(str)
    exam_preview_requested = pyqtSignal(str, str)

    def __init__(self, api_client: ExamHubApiClient, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.api_client = api_client
        self._active_tab = "dashboard"
        self._tab_buttons: dict[str, QPushButton] = {}
        self._dashboard: dict[str, Any] | None = None
        self._exams: list[dict[str, Any]] = []
        self._questions: list[dict[str, Any]] = []
        self._students: list[dict[str, Any]] = []
        self._submissions: list[dict[str, Any]] = []

        outer = QVBoxLayout(self)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.setSpacing(0)

        self.scroll = QScrollArea()
        self.scroll.setWidgetResizable(True)
        self.scroll.setFrameShape(QFrame.Shape.NoFrame)
        outer.addWidget(self.scroll)

        self.container = QWidget()
        self.container.setObjectName("WhitePage")
        self.scroll.setWidget(self.container)

        root = QVBoxLayout(self.container)
        root.setContentsMargins(32, 24, 32, 32)
        root.setSpacing(18)

        # Admin Soft Pastel Header Banner
        banner = QFrame()
        banner.setObjectName("HeaderBand")
        bh = QHBoxLayout(banner)
        bh.setContentsMargins(24, 18, 24, 18)
        bh.setSpacing(16)

        b_left = QVBoxLayout()
        b_left.setSpacing(4)
        top_badge = PillLabel("CỔNG QUẢN TRỊ VIÊN", "brand")
        b_left.addWidget(top_badge)
        title = QLabel("Quản trị hệ thống ExamHub")
        title.setObjectName("PageTitle")
        b_left.addWidget(title)
        sub = QLabel(
            "Theo dõi số liệu thời gian thực, quản lý đề thi, ngân hàng câu hỏi, học sinh và bài làm."
        )
        sub.setObjectName("MutedText")
        sub.setWordWrap(True)
        b_left.addWidget(sub)
        bh.addLayout(b_left, 1)

        b_actions = QVBoxLayout()
        b_actions.setSpacing(8)
        refresh_btn = QPushButton("↻ Làm mới số liệu")
        refresh_btn.setObjectName("PrimaryButton")
        refresh_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        refresh_btn.clicked.connect(lambda: self.refresh(force=True))
        b_actions.addWidget(refresh_btn)

        web_btn = QPushButton("Mở Admin Web ↗")
        web_btn.setObjectName("SecondaryButton")
        web_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        web_btn.clicked.connect(
            lambda: QDesktopServices.openUrl(QUrl(f"{self.api_client.base_url}/admin"))
        )
        b_actions.addWidget(web_btn)
        bh.addLayout(b_actions)
        root.addWidget(banner)

        # Tabs strip
        tab_bar = QFrame()
        tab_bar.setStyleSheet(
            "background-color: #F7F7FC; border: 1.5px solid #ECE8F2; border-radius: 14px;"
        )
        tb_row = QHBoxLayout(tab_bar)
        tb_row.setContentsMargins(5, 5, 5, 5)
        tb_row.setSpacing(4)

        tabs = [
            ("dashboard", "Tổng quan"),
            ("exams", "Đề thi"),
            ("questions", "Ngân hàng câu hỏi"),
            ("students", "Học sinh"),
            ("submissions", "Bài làm"),
        ]
        for key, label in tabs:
            btn = QPushButton(label)
            btn.setObjectName("SegmentButtonActive" if key == "dashboard" else "SegmentButton")
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(lambda _chk=False, k=key: self._switch_tab(k))
            self._tab_buttons[key] = btn
            tb_row.addWidget(btn)
        tb_row.addStretch(1)
        root.addWidget(tab_bar)

        # Search + action bar (hidden on dashboard)
        self.tool_row = QWidget()
        tr = QHBoxLayout(self.tool_row)
        tr.setContentsMargins(0, 0, 0, 0)
        tr.setSpacing(10)
        self.search_input = QLineEdit()
        self.search_input.setPlaceholderText("Tìm kiếm nhanh...")
        self.search_input.setClearButtonEnabled(True)
        self.search_input.setMinimumHeight(38)
        self.search_input.textChanged.connect(self._render_current_tab)
        tr.addWidget(self.search_input, 1)

        self.add_student_btn = QPushButton("+ Thêm học sinh")
        self.add_student_btn.setObjectName("PrimaryButton")
        self.add_student_btn.setMinimumHeight(38)
        self.add_student_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.add_student_btn.clicked.connect(self._open_create_student)
        self.add_student_btn.hide()
        tr.addWidget(self.add_student_btn)

        self.tool_row.hide()
        root.addWidget(self.tool_row)

        # Status / error message
        self.status_lbl = QLabel("")
        self.status_lbl.setObjectName("SubtleMeta")
        root.addWidget(self.status_lbl)

        # Dynamic Content Host
        self.content_host = QWidget()
        self.content_layout = QVBoxLayout(self.content_host)
        self.content_layout.setContentsMargins(0, 0, 0, 0)
        self.content_layout.setSpacing(14)
        root.addWidget(self.content_host)

        root.addStretch(1)

    def _switch_tab(self, key: str) -> None:
        self._active_tab = key
        for k, btn in self._tab_buttons.items():
            btn.setObjectName("SegmentButtonActive" if k == key else "SegmentButton")
            btn.style().unpolish(btn)
            btn.style().polish(btn)

        self.tool_row.setVisible(key != "dashboard")
        self.add_student_btn.setVisible(key == "students")
        self.search_input.blockSignals(True)
        self.search_input.clear()
        self.search_input.blockSignals(False)
        self.refresh(force=False)

    def refresh(self, *, force: bool = False) -> None:
        tab = self._active_tab
        self.status_lbl.setText("Đang tải dữ liệu quản trị...")

        def _err(exc: Exception) -> None:
            msg = exc.message if isinstance(exc, ApiError) else str(exc)
            self.status_lbl.setText(f"Không thể tải dữ liệu: {msg}")

        if tab == "dashboard":
            if not force and self._dashboard is not None:
                self._render_current_tab()
                return
            run_async(
                self.api_client.get_admin_dashboard,
                on_success=lambda d: (setattr(self, "_dashboard", d), self._render_current_tab()),
                on_error=_err,
                parent_guard=self,
            )
        elif tab == "exams":
            if not force and self._exams:
                self._render_current_tab()
                return
            run_async(
                self.api_client.get_admin_exams,
                on_success=lambda rows: (setattr(self, "_exams", rows), self._render_current_tab()),
                on_error=_err,
                parent_guard=self,
            )
        elif tab == "questions":
            if not force and self._questions:
                self._render_current_tab()
                return
            run_async(
                self.api_client.get_admin_questions,
                on_success=lambda rows: (setattr(self, "_questions", rows), self._render_current_tab()),
                on_error=_err,
                parent_guard=self,
            )
        elif tab == "students":
            if not force and self._students:
                self._render_current_tab()
                return
            run_async(
                self.api_client.get_admin_students,
                on_success=lambda rows: (setattr(self, "_students", rows), self._render_current_tab()),
                on_error=_err,
                parent_guard=self,
            )
        elif tab == "submissions":
            if not force and self._submissions:
                self._render_current_tab()
                return
            run_async(
                self.api_client.get_admin_submissions,
                on_success=lambda rows: (setattr(self, "_submissions", rows), self._render_current_tab()),
                on_error=_err,
                parent_guard=self,
            )

    def _clear(self) -> None:
        while self.content_layout.count():
            item = self.content_layout.takeAt(0)
            w = item.widget()
            if w is not None:
                w.deleteLater()
            elif item.layout() is not None:
                while item.layout().count():
                    sub = item.layout().takeAt(0)
                    if sub.widget() is not None:
                        sub.widget().deleteLater()

    def _render_current_tab(self) -> None:
        self._clear()
        tab = self._active_tab
        q = self.search_input.text().strip()
        if tab == "dashboard":
            self._render_dashboard()
        elif tab == "exams":
            self._render_exams(q)
        elif tab == "questions":
            self._render_questions(q)
        elif tab == "students":
            self._render_students(q)
        elif tab == "submissions":
            self._render_submissions(q)

    def _render_dashboard(self) -> None:
        d = self._dashboard or {}
        kpis = d.get("kpis") or {}
        self.status_lbl.setText("Số liệu thời gian thực từ cơ sở dữ liệu Supabase.")

        cards_meta = [
            ("Tổng số học sinh", kpis.get("totalStudents", 0), "#E9E2FF", "#DDD4FB", "#5346A8"),
            ("Môn thi đang bật", kpis.get("totalSubjects", 0), "#DDEEFF", "#C5E0FA", "#1F5B94"),
            ("Tổng số đề thi", kpis.get("totalExams", 0), "#DDF5E9", "#BEEBD4", "#1F6E4C"),
            ("Ngân hàng câu hỏi", kpis.get("totalQuestions", 0), "#FFF1C9", "#F6E0A2", "#83580D"),
            ("Kỳ thi đang mở", kpis.get("openExams", 0), "#DDF5E9", "#BEEBD4", "#1F6E4C"),
            ("Bài thi hoàn thành", kpis.get("completedSessions", 0), "#E5E8FF", "#CED4FC", "#3E47A6"),
            ("Đang làm bài", kpis.get("inProgressSessions", 0), "#FFE5D9", "#FBD1BE", "#9A4624"),
            ("Chờ chấm tự luận", kpis.get("pendingGrading", 0), "#FFE1EC", "#F8C6D8", "#9E2F5A"),
        ]
        grid = QGridLayout()
        grid.setHorizontalSpacing(12)
        grid.setVerticalSpacing(12)
        for i, (label, val, bg, border, ink) in enumerate(cards_meta):
            c = QFrame()
            c.setStyleSheet(
                f"background-color: #FFFFFF; border: 1.5px solid {border}; border-radius: 15px;"
            )
            cl = QVBoxLayout(c)
            cl.setContentsMargins(16, 14, 16, 14)
            cl.setSpacing(6)
            lbl = QLabel(label)
            lbl.setStyleSheet("font-size: 12px; font-weight: 700; color: #55576A;")
            cl.addWidget(lbl)
            v_lbl = QLabel(str(val))
            v_lbl.setStyleSheet(
                f"background-color: {bg}; color: {ink}; border-radius: 10px; "
                "padding: 4px 10px; font-size: 22px; font-weight: 800;"
            )
            v_lbl.setMaximumWidth(110)
            cl.addWidget(v_lbl)
            grid.addWidget(c, i // 4, i % 4)
        self.content_layout.addLayout(grid)

        # Active exams summary
        active_exams = d.get("activeExams") or []
        act_card = QFrame()
        act_card.setObjectName("HairlineLedger")
        al = QVBoxLayout(act_card)
        al.setContentsMargins(18, 16, 18, 16)
        al.setSpacing(10)
        hdr = QLabel(f"Kỳ thi đang mở & sắp diễn ra ({len(active_exams)})")
        hdr.setObjectName("SectionTitle")
        al.addWidget(hdr)
        if not active_exams:
            empty = QLabel("Chưa có kỳ thi nào đang mở.")
            empty.setObjectName("SubtleMeta")
            al.addWidget(empty)
        else:
            for ex in active_exams:
                row = QFrame()
                row.setObjectName("LedgerRow")
                rl = QHBoxLayout(row)
                rl.setContentsMargins(4, 8, 4, 8)
                rl.setSpacing(10)
                col = QVBoxLayout()
                t = QLabel(str(ex.get("title", "")))
                t.setStyleSheet("font-size: 13.5px; font-weight: 700; color: #303247;")
                m = QLabel(
                    f"{ex.get('subject_name', '')} · {ex.get('attempt_count', 0)} lượt thi · "
                    f"{ex.get('in_progress_count', 0)} đang làm"
                )
                m.setObjectName("SubtleMeta")
                col.addWidget(t)
                col.addWidget(m)
                rl.addLayout(col, 1)
                st = str(ex.get("status", ""))
                rl.addWidget(PillLabel(EXAM_STATUS_LABELS.get(st, st), status_pill_tone(st)))
                al.addWidget(row)
        self.content_layout.addWidget(act_card)

    def _render_exams(self, q: str) -> None:
        items = [
            e for e in self._exams
            if not q or match_vi(f"{e.get('title', '')} {e.get('subjectName', '')}", q)
        ]
        self.status_lbl.setText(f"Hiển thị {len(items)} / {len(self._exams)} đề thi.")
        ledger = QFrame()
        ledger.setObjectName("HairlineLedger")
        ll = QVBoxLayout(ledger)
        ll.setContentsMargins(16, 12, 16, 12)
        ll.setSpacing(4)

        if not items:
            lbl = QLabel("Không có đề thi phù hợp.")
            lbl.setObjectName("MutedText")
            ll.addWidget(lbl)
        else:
            for idx, ex in enumerate(items):
                row = QFrame()
                row.setObjectName("LedgerRowLast" if idx == len(items) - 1 else "LedgerRow")
                rl = QHBoxLayout(row)
                rl.setContentsMargins(6, 10, 6, 10)
                rl.setSpacing(10)

                col = QVBoxLayout()
                col.setSpacing(3)
                t = QLabel(str(ex.get("title", "")))
                t.setStyleSheet("font-size: 14px; font-weight: 700; color: #303247;")
                meta = QLabel(
                    f"{ex.get('subjectName', '')} · Khối {ex.get('grade', '')} · "
                    f"{ex.get('questionCount', 0)} câu · {ex.get('durationMinutes', 0)} phút · "
                    f"Thang {ex.get('totalPoints', 10)}đ"
                )
                meta.setObjectName("SubtleMeta")
                col.addWidget(t)
                col.addWidget(meta)
                rl.addLayout(col, 1)

                st = str(ex.get("status", "DRAFT"))
                rl.addWidget(PillLabel(EXAM_STATUS_LABELS.get(st, st), status_pill_tone(st)))

                eid = str(ex.get("id", ""))
                next_status = "CLOSED" if st == "OPEN" else "OPEN"
                toggle_lbl = "Đóng đề" if st == "OPEN" else "Mở đề"
                t_btn = QPushButton(toggle_lbl)
                t_btn.setObjectName("SecondaryButton")
                t_btn.setCursor(Qt.CursorShape.PointingHandCursor)
                t_btn.clicked.connect(lambda _c=False, id_=eid, ns=next_status: self._toggle_exam(id_, ns))
                rl.addWidget(t_btn)

                del_btn = QPushButton("Xóa")
                del_btn.setStyleSheet(
                    "QPushButton { background-color: #FFE1EC; color: #9E2F5A; border: 1px solid #F8C6D8; "
                    "border-radius: 10px; padding: 6px 12px; font-size: 12px; font-weight: 700; }"
                    "QPushButton:hover { background-color: #F8C6D8; }"
                )
                del_btn.setCursor(Qt.CursorShape.PointingHandCursor)
                del_btn.clicked.connect(
                    lambda _c=False, id_=eid, nm=str(ex.get("title", "")): self._delete_exam(id_, nm)
                )
                rl.addWidget(del_btn)
                ll.addWidget(row)
        self.content_layout.addWidget(ledger)

    def _toggle_exam(self, exam_id: str, next_status: str) -> None:
        run_async(
            lambda: self.api_client.set_admin_exam_status(exam_id, next_status),
            on_success=lambda _r: (self._exams.clear(), self._dashboard is None or setattr(self, "_dashboard", None), self.refresh(force=True)),
            on_error=lambda e: QMessageBox.warning(self, "Lỗi", str(e)),
            parent_guard=self,
        )

    def _delete_exam(self, exam_id: str, title: str) -> None:
        ans = QMessageBox.question(
            self,
            "Xóa đề thi",
            f"Bạn chắc chắn muốn xóa đề:\n\"{title}\"?",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
            QMessageBox.StandardButton.No,
        )
        if ans != QMessageBox.StandardButton.Yes:
            return
        run_async(
            lambda: self.api_client.delete_admin_exam(exam_id),
            on_success=lambda _r: (self._exams.clear(), setattr(self, "_dashboard", None), self.refresh(force=True)),
            on_error=lambda e: QMessageBox.warning(self, "Không thể xóa đề", str(e)),
            parent_guard=self,
        )

    def _render_questions(self, q: str) -> None:
        items = [
            x for x in self._questions
            if not q or match_vi(
                f"{x.get('subjectName', '')} {x.get('chapter', '')} {_strip_html(str(x.get('content', '')))}", q
            )
        ]
        self.status_lbl.setText(f"Hiển thị {len(items)} / {len(self._questions)} câu hỏi trong ngân hàng.")
        ledger = QFrame()
        ledger.setObjectName("HairlineLedger")
        ll = QVBoxLayout(ledger)
        ll.setContentsMargins(16, 12, 16, 12)
        ll.setSpacing(4)
        for idx, item in enumerate(items[:80]):
            row = QFrame()
            row.setObjectName("LedgerRowLast" if idx == min(len(items), 80) - 1 else "LedgerRow")
            rl = QHBoxLayout(row)
            rl.setContentsMargins(6, 9, 6, 9)
            rl.setSpacing(10)

            col = QVBoxLayout()
            col.setSpacing(3)
            txt = _strip_html(str(item.get("content", "")))
            if len(txt) > 130:
                txt = txt[:128] + "…"
            c_lbl = QLabel(txt)
            c_lbl.setWordWrap(True)
            c_lbl.setStyleSheet("font-size: 13px; font-weight: 600; color: #303247;")
            q_type = QUESTION_TYPE_LABELS.get(str(item.get("questionType", "")), str(item.get("questionType", "")))
            diff = DIFFICULTY_LABELS.get(str(item.get("difficulty", "")), str(item.get("difficulty", "")))
            m_lbl = QLabel(f"{item.get('subjectName', '')} · Khối {item.get('grade', '')} · {q_type} · {diff}")
            m_lbl.setObjectName("SubtleMeta")
            col.addWidget(c_lbl)
            col.addWidget(m_lbl)
            rl.addLayout(col, 1)
            ll.addWidget(row)
        self.content_layout.addWidget(ledger)

    def _render_students(self, q: str) -> None:
        items = [
            s for s in self._students
            if not q or match_vi(f"{s.get('fullName', '')} {s.get('email', '')} {s.get('studentCode', '')}", q)
        ]
        self.status_lbl.setText(f"Hiển thị {len(items)} / {len(self._students)} học sinh.")
        ledger = QFrame()
        ledger.setObjectName("HairlineLedger")
        ll = QVBoxLayout(ledger)
        ll.setContentsMargins(16, 12, 16, 12)
        ll.setSpacing(4)
        for idx, st in enumerate(items):
            row = QFrame()
            row.setObjectName("LedgerRowLast" if idx == len(items) - 1 else "LedgerRow")
            rl = QHBoxLayout(row)
            rl.setContentsMargins(6, 10, 6, 10)
            rl.setSpacing(10)

            col = QVBoxLayout()
            col.setSpacing(2)
            n = QLabel(f"{st.get('fullName', '')}  ({st.get('email', '')})")
            n.setStyleSheet("font-size: 13.5px; font-weight: 700; color: #303247;")
            m = QLabel(
                f"Mã: {st.get('studentCode') or '—'} · Lớp {st.get('className') or '—'} · "
                f"Đã thi: {st.get('attemptCount', 0)} lượt"
            )
            m.setObjectName("SubtleMeta")
            col.addWidget(n)
            col.addWidget(m)
            rl.addLayout(col, 1)

            status = str(st.get("status", "ACTIVE"))
            is_active = status == "ACTIVE"
            rl.addWidget(PillLabel("Hoạt động" if is_active else "Đã khóa", "emerald" if is_active else "danger"))

            next_st = "LOCKED" if is_active else "ACTIVE"
            btn = QPushButton("Khóa" if is_active else "Mở khóa")
            btn.setObjectName("SecondaryButton")
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(
                lambda _c=False, sid=str(st["id"]), ns=next_st, cn=st.get("className"): self._toggle_student(sid, ns, cn)
            )
            rl.addWidget(btn)
            ll.addWidget(row)
        self.content_layout.addWidget(ledger)

    def _toggle_student(self, sid: str, next_status: str, class_name: str | None) -> None:
        run_async(
            lambda: self.api_client.set_admin_student_status(sid, next_status, class_name),
            on_success=lambda _r: (self._students.clear(), self.refresh(force=True)),
            on_error=lambda e: QMessageBox.warning(self, "Lỗi", str(e)),
            parent_guard=self,
        )

    def _open_create_student(self) -> None:
        dlg = CreateStudentDialog(self.api_client, parent=self)
        if dlg.exec() == QDialog.DialogCode.Accepted and dlg.created:
            self._students.clear()
            self._dashboard = None
            self.refresh(force=True)

    def _render_submissions(self, q: str) -> None:
        items = [
            s for s in self._submissions
            if not q or match_vi(f"{s.get('student_name', '')} {s.get('exam_title', '')}", q)
        ]
        self.status_lbl.setText(f"Hiển thị {len(items)} / {len(self._submissions)} lượt làm bài.")
        ledger = QFrame()
        ledger.setObjectName("HairlineLedger")
        ll = QVBoxLayout(ledger)
        ll.setContentsMargins(16, 12, 16, 12)
        ll.setSpacing(4)
        if not items:
            empty = QLabel("Chưa có bài làm nào được ghi nhận.")
            empty.setObjectName("MutedText")
            ll.addWidget(empty)
        else:
            for idx, sub in enumerate(items[:80]):
                row = QFrame()
                row.setObjectName("LedgerRowLast" if idx == min(len(items), 80) - 1 else "LedgerRow")
                rl = QHBoxLayout(row)
                rl.setContentsMargins(6, 10, 6, 10)
                rl.setSpacing(10)

                col = QVBoxLayout()
                col.setSpacing(2)
                t = QLabel(f"{sub.get('student_name', '')} — {sub.get('exam_title', '')}")
                t.setStyleSheet("font-size: 13.5px; font-weight: 700; color: #303247;")
                m = QLabel(
                    f"{sub.get('subject_name', '')} · Nộp lúc {format_datetime_vi(sub.get('submitted_at'))}"
                )
                m.setObjectName("SubtleMeta")
                col.addWidget(t)
                col.addWidget(m)
                rl.addLayout(col, 1)

                score = float(sub.get("total_score") or 0)
                max_s = float(sub.get("max_score") or 10)
                rl.addWidget(PillLabel(f"{score:.2f} / {max_s:g}", "brand"))

                sid = str(sub.get("session_id") or sub.get("id") or "")
                if sid:
                    v_btn = QPushButton("Xem bài →")
                    v_btn.setObjectName("SecondaryButton")
                    v_btn.setCursor(Qt.CursorShape.PointingHandCursor)
                    v_btn.clicked.connect(lambda _c=False, s_id=sid: self.result_requested.emit(s_id))
                    rl.addWidget(v_btn)
                ll.addWidget(row)
        self.content_layout.addWidget(ledger)
