from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from PyQt6.QtCore import Qt, QTimer, pyqtSignal
from PyQt6.QtGui import QKeyEvent
from PyQt6.QtWidgets import (
    QComboBox,
    QFrame,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QMessageBox,
    QPlainTextEdit,
    QPushButton,
    QScrollArea,
    QVBoxLayout,
    QWidget,
)

from desktop.api_client import ApiError, ExamHubApiClient
from desktop.config import QUESTION_TYPE_LABELS
from desktop.math_format import format_plain_math, format_rich_html, format_unicode_math
from desktop.widgets.svg_badge import (
    AutoHeightRichText,
    PillLabel,
    create_media_attachment_widget,
    h_divider,
)
from desktop.workers import run_async


class ChoiceOptionCard(QFrame):
    """Full-width clickable option card for SINGLE_CHOICE and MULTIPLE_CHOICE."""

    toggled = pyqtSignal(str)

    def __init__(
        self,
        option_id: str,
        label_text: str,
        body_html: str,
        *,
        selected: bool,
        multi: bool,
        parent: QWidget | None = None,
    ) -> None:
        super().__init__(parent)
        self.option_id = option_id
        self._selected = selected
        self._multi = multi
        self.setCursor(Qt.CursorShape.PointingHandCursor)

        row = QHBoxLayout(self)
        row.setContentsMargins(14, 12, 14, 12)
        row.setSpacing(12)

        self.badge = QLabel(label_text)
        self.badge.setFixedSize(28, 28)
        self.badge.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.badge.setAttribute(Qt.WidgetAttribute.WA_TransparentForMouseEvents, True)
        row.addWidget(self.badge, alignment=Qt.AlignmentFlag.AlignTop)

        self.rich = AutoHeightRichText(
            f"<div style='font-family:Segoe UI,sans-serif;font-size:13.5px;color:#303247;'>{body_html}</div>"
        )
        self.rich.setAttribute(Qt.WidgetAttribute.WA_TransparentForMouseEvents, True)
        row.addWidget(self.rich, 1)

        self.set_selected(selected)

    def set_selected(self, selected: bool) -> None:
        self._selected = selected
        radius = "8px" if self._multi else "14px"
        if selected:
            self.setStyleSheet(
                "ChoiceOptionCard { background-color: #F5F2FF; border: 2px solid #8175D8; "
                "border-bottom: 3px solid #6D60C5; border-radius: 13px; }"
            )
            self.badge.setStyleSheet(
                f"background-color: #8175D8; color: #FFFFFF; border-radius: {radius}; "
                "font-size: 12px; font-weight: 800;"
            )
        else:
            self.setStyleSheet(
                "ChoiceOptionCard { background-color: #FFFFFF; border: 2px solid #E5D8C6; "
                "border-bottom: 3px solid #D6C5AE; border-radius: 13px; }"
                "ChoiceOptionCard:hover { border-color: #CDBBA3; background-color: #FFF9EE; }"
            )
            self.badge.setStyleSheet(
                f"background-color: #F7F7FC; color: #55576A; border: 1.5px solid #ECE8F2; border-radius: {radius}; "
                "font-size: 12px; font-weight: 800;"
            )

    def mousePressEvent(self, event) -> None:  # type: ignore[override]
        if event.button() == Qt.MouseButton.LeftButton:
            self.toggled.emit(self.option_id)
        super().mousePressEvent(event)


def _is_answered(q: dict[str, Any], ans: Any) -> bool:
    if not isinstance(ans, dict):
        return False
    qt = str(q.get("questionType", ""))
    if qt == "SINGLE_CHOICE":
        return bool(ans.get("selectedOptionId"))
    if qt == "MULTIPLE_CHOICE":
        return len(ans.get("selectedOptionIds") or []) > 0
    if qt == "TRUE_FALSE":
        sts = ans.get("statements") or {}
        return isinstance(sts, dict) and any(v is not None for v in sts.values())
    if qt in ("SHORT_ANSWER", "ESSAY"):
        return bool(str(ans.get("text") or "").strip())
    if qt == "FILL_IN_BLANK":
        blanks = ans.get("blanks") or {}
        return isinstance(blanks, dict) and any(str(v).strip() for v in blanks.values())
    if qt == "MATCHING":
        pairs = ans.get("pairs") or {}
        return isinstance(pairs, dict) and any(str(v).strip() for v in pairs.values())
    return False


class ExamRoomView(QWidget):
    """Distraction-free exam workstation supporting all 7 question types, timer & autosave."""

    submitted = pyqtSignal(str)  # session_id
    exit_requested = pyqtSignal()

    def __init__(self, api_client: ExamHubApiClient, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.api_client = api_client
        self._session_id = ""
        self._session: dict[str, Any] = {}
        self._questions: list[dict[str, Any]] = []
        self._answers: dict[str, Any] = {}
        self._marked: dict[str, bool] = {}
        self._seq_map: dict[str, int] = {}
        self._current_idx = 0
        self._expires_epoch = 0.0
        self._skew_sec = 0.0
        self._is_submitting = False
        self._active_exam = False
        self._palette_buttons: list[QPushButton] = []
        self._pending_saves: dict[str, QTimer] = {}

        self.clock_timer = QTimer(self)
        self.clock_timer.setInterval(1000)
        self.clock_timer.timeout.connect(self._tick_countdown)

        root = QVBoxLayout(self)
        root.setContentsMargins(0, 0, 0, 0)
        root.setSpacing(0)

        # Fixed Top Bar (60px)
        topbar = QFrame()
        topbar.setObjectName("TopBar")
        topbar.setFixedHeight(60)
        tb = QHBoxLayout(topbar)
        tb.setContentsMargins(20, 8, 20, 8)
        tb.setSpacing(14)

        left_meta = QVBoxLayout()
        left_meta.setSpacing(1)
        self.exam_title_lbl = QLabel("Phòng thi trực tuyến")
        self.exam_title_lbl.setStyleSheet("font-size: 14.5px; font-weight: 800; color: #303247;")
        self.subject_lbl = QLabel("")
        self.subject_lbl.setStyleSheet("font-size: 11.5px; font-weight: 600; color: #6E7085;")
        left_meta.addWidget(self.exam_title_lbl)
        left_meta.addWidget(self.subject_lbl)
        tb.addLayout(left_meta, 1)

        self.progress_pill = PillLabel("Đã làm 0/0", "neutral")
        tb.addWidget(self.progress_pill)

        self.save_status_lbl = QLabel("Sẵn sàng")
        self.save_status_lbl.setStyleSheet("font-size: 12px; font-weight: 600; color: #6E7085; min-width: 125px;")
        tb.addWidget(self.save_status_lbl)

        self.timer_pill = QLabel("00:00")
        self.timer_pill.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.timer_pill.setMinimumWidth(98)
        self.timer_pill.setStyleSheet(
            "background-color: #FFF9EE; border: 2px solid #E2D5C3; border-radius: 10px; "
            "padding: 5px 12px; font-family: Consolas, monospace; font-size: 16px; font-weight: 800; color: #303247;"
        )
        tb.addWidget(self.timer_pill)

        self.submit_top_btn = QPushButton("Nộp bài")
        self.submit_top_btn.setObjectName("PrimaryButton")
        self.submit_top_btn.setMinimumHeight(36)
        self.submit_top_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.submit_top_btn.clicked.connect(lambda: self._confirm_submit())
        tb.addWidget(self.submit_top_btn)

        exit_btn = QPushButton("Rời phòng")
        exit_btn.setObjectName("SecondaryButton")
        exit_btn.setMinimumHeight(36)
        exit_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        exit_btn.clicked.connect(self._request_exit)
        tb.addWidget(exit_btn)

        root.addWidget(topbar)

        # Workspace: Left Question Canvas + Right 288px Palette
        workspace = QHBoxLayout()
        workspace.setContentsMargins(0, 0, 0, 0)
        workspace.setSpacing(0)

        # Left scrollable canvas
        canvas_scroll = QScrollArea()
        canvas_scroll.setWidgetResizable(True)
        canvas_scroll.setFrameShape(QFrame.Shape.NoFrame)
        canvas_scroll.setStyleSheet("background-color: #F9FAFC;")

        canvas_page = QWidget()
        canvas_page.setObjectName("CentralCanvas")
        canvas_scroll.setWidget(canvas_page)

        self.canvas_layout = QVBoxLayout(canvas_page)
        self.canvas_layout.setContentsMargins(32, 24, 32, 28)
        self.canvas_layout.setSpacing(16)

        # Question card
        q_card = QFrame()
        q_card.setObjectName("HairlineCard")
        qc_layout = QVBoxLayout(q_card)
        qc_layout.setContentsMargins(24, 22, 24, 22)
        qc_layout.setSpacing(14)

        q_head = QHBoxLayout()
        q_head.setSpacing(8)
        self.q_num_lbl = QLabel("Câu 1 / 1")
        self.q_num_lbl.setStyleSheet("font-size: 15.5px; font-weight: 800; color: #303247;")
        q_head.addWidget(self.q_num_lbl)

        self.q_type_pill = PillLabel("Trắc nghiệm", "neutral")
        q_head.addWidget(self.q_type_pill)

        self.q_points_pill = PillLabel("", "brand")
        q_head.addWidget(self.q_points_pill)
        q_head.addStretch(1)

        self.flag_btn = QPushButton("Đánh dấu xem lại (F)")
        self.flag_btn.setObjectName("SecondaryButton")
        self.flag_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.flag_btn.clicked.connect(self._toggle_flag)
        q_head.addWidget(self.flag_btn)
        qc_layout.addLayout(q_head)

        qc_layout.addWidget(h_divider())

        self.stem_browser = AutoHeightRichText()
        qc_layout.addWidget(self.stem_browser)

        # Media container
        self.media_host = QWidget()
        self.media_layout = QVBoxLayout(self.media_host)
        self.media_layout.setContentsMargins(0, 0, 0, 0)
        self.media_layout.setSpacing(8)
        qc_layout.addWidget(self.media_host)

        # Interactive answer container
        self.answer_host = QWidget()
        self.answer_layout = QVBoxLayout(self.answer_host)
        self.answer_layout.setContentsMargins(0, 4, 0, 0)
        self.answer_layout.setSpacing(10)
        qc_layout.addWidget(self.answer_host)

        self.canvas_layout.addWidget(q_card)

        # Bottom prev/next navigation
        nav_row = QHBoxLayout()
        nav_row.setSpacing(10)
        self.prev_btn = QPushButton("← Câu trước")
        self.prev_btn.setObjectName("SecondaryButton")
        self.prev_btn.setMinimumHeight(38)
        self.prev_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.prev_btn.clicked.connect(lambda: self._go_question(self._current_idx - 1))
        nav_row.addWidget(self.prev_btn)

        nav_row.addStretch(1)
        hint_lbl = QLabel("Phím tắt: ← / → chuyển câu · 1–4 chọn đáp án · F đánh dấu")
        hint_lbl.setStyleSheet("font-size: 11.5px; color: #64748B;")
        nav_row.addWidget(hint_lbl)
        nav_row.addStretch(1)

        self.next_btn = QPushButton("Câu tiếp theo →")
        self.next_btn.setObjectName("SecondaryButton")
        self.next_btn.setMinimumHeight(38)
        self.next_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.next_btn.clicked.connect(lambda: self._go_question(self._current_idx + 1))
        nav_row.addWidget(self.next_btn)

        self.canvas_layout.addLayout(nav_row)
        self.canvas_layout.addStretch(1)

        workspace.addWidget(canvas_scroll, 1)

        # Right Palette Rail (288px)
        palette = QFrame()
        palette.setObjectName("PaletteRail")
        palette.setFixedWidth(288)
        pl = QVBoxLayout(palette)
        pl.setContentsMargins(16, 18, 16, 18)
        pl.setSpacing(12)

        p_title = QLabel("Bảng điều hướng câu hỏi")
        p_title.setStyleSheet("font-size: 14px; font-weight: 800; color: #303247;")
        pl.addWidget(p_title)

        self.palette_stats = QLabel("Đã làm: 0 · Đánh dấu: 0")
        self.palette_stats.setStyleSheet("font-size: 12px; font-weight: 600; color: #55576A;")
        pl.addWidget(self.palette_stats)

        grid_scroll = QScrollArea()
        grid_scroll.setWidgetResizable(True)
        grid_scroll.setFrameShape(QFrame.Shape.NoFrame)
        self.grid_host = QWidget()
        self.grid_host.setStyleSheet("background: transparent;")
        self.palette_grid = QGridLayout(self.grid_host)
        self.palette_grid.setContentsMargins(0, 4, 0, 4)
        self.palette_grid.setHorizontalSpacing(7)
        self.palette_grid.setVerticalSpacing(7)
        self.palette_grid.setAlignment(Qt.AlignmentFlag.AlignTop | Qt.AlignmentFlag.AlignLeft)
        grid_scroll.setWidget(self.grid_host)
        pl.addWidget(grid_scroll, 1)

        pl.addWidget(h_divider())

        legend = QLabel(
            "● Viền đỏ: Đang xem    ● Xanh: Đã trả lời\n"
            "● Vàng: Đánh dấu      ● Trắng: Chưa làm"
        )
        legend.setStyleSheet("font-size: 11px; color: #6E7085; line-height: 1.5;")
        pl.addWidget(legend)

        self.submit_side_btn = QPushButton("Nộp bài thi")
        self.submit_side_btn.setObjectName("PrimaryButton")
        self.submit_side_btn.setMinimumHeight(40)
        self.submit_side_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.submit_side_btn.clicked.connect(lambda: self._confirm_submit())
        pl.addWidget(self.submit_side_btn)

        workspace.addWidget(palette)
        root.addLayout(workspace, 1)

    @property
    def is_active_exam(self) -> bool:
        return self._active_exam

    def load_preview_sample(self) -> None:
        """Load a non-mutating sample session solely for offline UI/screenshot verification."""
        self._stop_timers()
        self._active_exam = False
        self._session_id = "preview"
        self._questions = [
            {
                "questionId": "q1",
                "questionType": "SINGLE_CHOICE",
                "points": 1,
                "content": "Cho hàm số $y = x^3 - 3x + 2$ trên đoạn $[0; 2]$. Tổng giá trị lớn nhất và giá trị nhỏ nhất của hàm số bằng bao nhiêu?",
                "options": [
                    {"id": "A", "label": "A", "text": "$2$"},
                    {"id": "B", "label": "B", "text": "$4$"},
                    {"id": "C", "label": "C", "text": "$6$"},
                    {"id": "D", "label": "D", "text": "$-2$"},
                ],
            },
            {
                "questionId": "q2",
                "questionType": "SINGLE_CHOICE",
                "points": 1,
                "content": "Tính tích phân $I = \\int_0^2 (2x + 1)\\,dx$.",
                "options": [
                    {"id": "A", "label": "A", "text": "$6$"},
                    {"id": "B", "label": "B", "text": "$4$"},
                ],
            },
            {
                "questionId": "q3",
                "questionType": "TRUE_FALSE",
                "points": 1,
                "content": "Xét tính đúng sai của các mệnh đề sau.",
                "options": [],
            },
            {
                "questionId": "q4",
                "questionType": "SHORT_ANSWER",
                "points": 1,
                "content": "Tìm nghiệm của phương trình $\\log_2(8x) = 5$.",
                "options": None,
            },
        ]
        self._answers = {"q2": {"selectedOptionId": "A"}}
        self._marked = {"q3": True}
        self._seq_map = {}
        self._current_idx = 0
        self.exam_title_lbl.setText("Đề luyện tập mẫu — Giải tích 12")
        self.subject_lbl.setText("Toán học · Lần thi #1")
        self.timer_pill.setText("44:35")
        self.save_status_lbl.setText("Đã lưu tự động")
        self._build_palette()
        self._render_current_question()

    def load_session(self, session_id: str) -> None:
        self._stop_timers()
        self._session_id = session_id
        self._is_submitting = False
        self._active_exam = False
        self.exam_title_lbl.setText("Đang nạp đề thi...")
        self.save_status_lbl.setText("Đang đồng bộ...")

        def _work():
            return self.api_client.get_session(session_id)

        def _on_ok(data: dict[str, Any]) -> None:
            self._init_session(data)

        def _on_err(exc: Exception) -> None:
            msg = exc.message if isinstance(exc, ApiError) else str(exc)
            QMessageBox.warning(self, "Lỗi mở phòng thi", msg)
            self.exit_requested.emit()

        run_async(_work, on_success=_on_ok, on_error=_on_err, parent_guard=self)

    def _stop_timers(self) -> None:
        self.clock_timer.stop()
        for t in list(self._pending_saves.values()):
            t.stop()
            t.deleteLater()
        self._pending_saves.clear()

    def _init_session(self, data: dict[str, Any]) -> None:
        sess = data.get("session") or {}
        if sess.get("status") != "IN_PROGRESS":
            self._active_exam = False
            self.submitted.emit(str(sess.get("id") or self._session_id))
            return

        self._session = sess
        self._questions = data.get("questions") or []
        raw_answers = data.get("answers") or {}
        self._answers = {}
        self._marked = {}
        self._seq_map = {}

        for q in self._questions:
            qid = str(q.get("questionId", ""))
            rec = raw_answers.get(qid) or {}
            self._answers[qid] = rec.get("answerData")
            self._marked[qid] = bool(rec.get("isMarked", False))
            self._seq_map[qid] = int(rec.get("clientSeq", 0))

        self.exam_title_lbl.setText(str(sess.get("examTitle", "Phòng thi")))
        self.subject_lbl.setText(
            f"{sess.get('subjectName', '')} · Lần thi #{sess.get('attemptNumber', 1)}"
        )

        # Clock skew sync
        try:
            exp_dt = datetime.fromisoformat(str(sess["expiresAt"]).replace("Z", "+00:00"))
            srv_dt = datetime.fromisoformat(str(sess["serverNow"]).replace("Z", "+00:00"))
            local_epoch = datetime.now().astimezone().timestamp()
            self._expires_epoch = exp_dt.timestamp()
            self._skew_sec = srv_dt.timestamp() - local_epoch
        except Exception:
            self._expires_epoch = datetime.now().timestamp() + 2700
            self._skew_sec = 0.0

        self._active_exam = True
        self._current_idx = 0
        self._build_palette()
        self._render_current_question()
        self._tick_countdown()
        self.clock_timer.start()
        self.save_status_lbl.setText("Đã đồng bộ")
        self.setFocus()

    def _tick_countdown(self) -> None:
        if not self._active_exam:
            return
        now_srv = datetime.now().timestamp() + self._skew_sec
        rem = max(0, int(self._expires_epoch - now_srv))
        mins, secs = divmod(rem, 60)
        hrs, mins = divmod(mins, 60)
        if hrs > 0:
            self.timer_pill.setText(f"{hrs:02d}:{mins:02d}:{secs:02d}")
        else:
            self.timer_pill.setText(f"{mins:02d}:{secs:02d}")

        if rem < 60:
            self.timer_pill.setStyleSheet(
                "background-color: #FEF2F2; border: 1.5px solid #DC2626; border-radius: 8px; "
                "padding: 5px 12px; font-family: Consolas, monospace; font-size: 16px; font-weight: 700; color: #B91C1C;"
            )
        elif rem < 300:
            self.timer_pill.setStyleSheet(
                "background-color: #FFFBEB; border: 1px solid #F59E0B; border-radius: 8px; "
                "padding: 5px 12px; font-family: Consolas, monospace; font-size: 16px; font-weight: 700; color: #83580D;"
            )
        else:
            self.timer_pill.setStyleSheet(
                "background-color: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 8px; "
                "padding: 5px 12px; font-family: Consolas, monospace; font-size: 16px; font-weight: 700; color: #0F172A;"
            )

        if rem <= 0 and not self._is_submitting:
            self._perform_submit(trigger="AUTO")

    def _clear_layout(self, layout) -> None:
        while layout.count():
            item = layout.takeAt(0)
            w = item.widget()
            if w is not None:
                w.deleteLater()
            elif item.layout() is not None:
                self._clear_layout(item.layout())

    def _build_palette(self) -> None:
        self._clear_layout(self.palette_grid)
        self._palette_buttons = []
        for idx, _q in enumerate(self._questions):
            btn = QPushButton(str(idx + 1))
            btn.setFixedSize(44, 36)
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(lambda _chk=False, i=idx: self._go_question(i))
            self._palette_buttons.append(btn)
            self.palette_grid.addWidget(btn, idx // 5, idx % 5)
        self._refresh_palette_styles()

    def _refresh_palette_styles(self) -> None:
        ans_cnt = 0
        flag_cnt = 0
        total = len(self._questions)
        for idx, q in enumerate(self._questions):
            qid = str(q.get("questionId", ""))
            answered = _is_answered(q, self._answers.get(qid))
            flagged = bool(self._marked.get(qid, False))
            if answered:
                ans_cnt += 1
            if flagged:
                flag_cnt += 1

            btn = self._palette_buttons[idx]
            is_cur = idx == self._current_idx
            border = "2.5px solid #8175D8" if is_cur else (
                "2px solid #F59E0B" if flagged else (
                    "2px solid #34D399" if answered else "1.5px solid #ECE8F2"
                )
            )
            bg = "#DDF5E9" if answered else ("#FFE5D9" if flagged else "#FFFFFF")
            fg = "#1F6E4C" if answered else ("#83580D" if flagged else "#303247")
            btn.setStyleSheet(
                f"QPushButton {{ background-color: {bg}; border: {border}; color: {fg}; "
                "border-radius: 10px; font-family: Consolas, monospace; font-size: 12.5px; font-weight: 800; padding: 0px; }}"
                "QPushButton:hover { border-color: #8175D8; }"
            )

        self.progress_pill.setText(f"Đã làm {ans_cnt}/{total}")
        self.palette_stats.setText(f"Đã làm: {ans_cnt}/{total}  ·  Đánh dấu: {flag_cnt}")

    def _go_question(self, idx: int) -> None:
        if 0 <= idx < len(self._questions):
            self._current_idx = idx
            self._render_current_question()
            self._refresh_palette_styles()

    def _render_current_question(self) -> None:
        if not self._questions:
            return
        q = self._questions[self._current_idx]
        qid = str(q.get("questionId", ""))
        total = len(self._questions)
        qt = str(q.get("questionType", "SINGLE_CHOICE"))

        self.q_num_lbl.setText(f"Câu {self._current_idx + 1} / {total}")
        self.q_type_pill.setText(QUESTION_TYPE_LABELS.get(qt, qt))
        pts = q.get("points")
        if pts is not None:
            self.q_points_pill.setText(f"{pts} điểm")
            self.q_points_pill.show()
        else:
            self.q_points_pill.hide()

        self._update_flag_button_style(bool(self._marked.get(qid, False)))
        self.prev_btn.setEnabled(self._current_idx > 0)
        self.next_btn.setEnabled(self._current_idx < total - 1)

        self.stem_browser.set_rich_html(
            format_rich_html(str(q.get("content", "")), q.get("codeSnippet"))
        )

        # Render media asynchronously
        self._clear_layout(self.media_layout)
        media_list = q.get("media") or []
        if media_list:
            self.media_host.show()
            for item in media_list:
                url = str(item.get("url", ""))
                caption = str(item.get("caption") or item.get("alt") or "")
                if not url:
                    continue
                placeholder = QLabel("Đang tải hình minh họa...")
                placeholder.setStyleSheet("font-size: 12px; color: #64748B;")
                self.media_layout.addWidget(placeholder)

                target_qid = qid

                def _fetch(u=url):
                    return self.api_client.fetch_media_bytes(u)

                def _loaded(raw: bytes, ph=placeholder, u=url, cap=caption, expected_qid=target_qid):
                    current_q = (
                        self._questions[self._current_idx]
                        if self._questions and self._current_idx < len(self._questions)
                        else None
                    )
                    if not current_q or str(current_q.get("questionId", "")) != expected_qid:
                        return
                    widget = create_media_attachment_widget(raw, u, caption=cap, max_width=520)
                    idx_w = self.media_layout.indexOf(ph)
                    if idx_w >= 0:
                        self.media_layout.insertWidget(idx_w, widget)
                    ph.deleteLater()

                def _failed(_exc: Exception, ph=placeholder):
                    try:
                        ph.setText("Không tải được tệp minh họa.")
                    except RuntimeError:
                        pass

                run_async(_fetch, on_success=_loaded, on_error=_failed, parent_guard=self)
        else:
            self.media_host.hide()

        # Render answer inputs
        self._clear_layout(self.answer_layout)
        cur_ans = self._answers.get(qid)
        options = q.get("options")

        if qt == "SINGLE_CHOICE":
            opts = options if isinstance(options, list) else []
            selected_id = cur_ans.get("selectedOptionId") if isinstance(cur_ans, dict) else None
            cards: list[ChoiceOptionCard] = []
            for idx, opt in enumerate(opts):
                oid = str(opt.get("id", ""))
                lbl = str(opt.get("label") or chr(65 + idx))
                card = ChoiceOptionCard(
                    oid,
                    lbl,
                    format_plain_math(str(opt.get("text", ""))),
                    selected=(selected_id == oid),
                    multi=False,
                )

                def _pick(chosen_id: str, q_id=qid, card_list=cards) -> None:
                    cur = self._answers.get(q_id)
                    cur_id = cur.get("selectedOptionId") if isinstance(cur, dict) else None
                    next_id = None if cur_id == chosen_id else chosen_id
                    payload = {"selectedOptionId": next_id} if next_id else None
                    for c in card_list:
                        c.set_selected(c.option_id == next_id)
                    self._update_answer(q_id, payload, immediate=True)

                card.toggled.connect(_pick)
                cards.append(card)
                self.answer_layout.addWidget(card)

        elif qt == "MULTIPLE_CHOICE":
            opts = options if isinstance(options, list) else []
            selected_set = set(
                cur_ans.get("selectedOptionIds") or [] if isinstance(cur_ans, dict) else []
            )
            cards_m: list[ChoiceOptionCard] = []
            for idx, opt in enumerate(opts):
                oid = str(opt.get("id", ""))
                lbl = str(opt.get("label") or chr(65 + idx))
                card = ChoiceOptionCard(
                    oid,
                    lbl,
                    format_plain_math(str(opt.get("text", ""))),
                    selected=(oid in selected_set),
                    multi=True,
                )

                def _toggle_multi(chosen_id: str, q_id=qid, card_list=cards_m) -> None:
                    cur = self._answers.get(q_id)
                    cur_list = list(cur.get("selectedOptionIds") or []) if isinstance(cur, dict) else []
                    if chosen_id in cur_list:
                        cur_list.remove(chosen_id)
                    else:
                        cur_list.append(chosen_id)
                    for c in card_list:
                        c.set_selected(c.option_id in cur_list)
                    payload = {"selectedOptionIds": cur_list} if cur_list else None
                    self._update_answer(q_id, payload, immediate=True)

                card.toggled.connect(_toggle_multi)
                cards_m.append(card)
                self.answer_layout.addWidget(card)

        elif qt == "TRUE_FALSE":
            sts = options if isinstance(options, list) else []
            cur_map = dict(cur_ans.get("statements") or {}) if isinstance(cur_ans, dict) else {}
            for st in sts:
                sid = str(st.get("id", ""))
                slabel = str(st.get("label") or sid)
                row_card = QFrame()
                row_card.setObjectName("SubtlePanel")
                rl = QHBoxLayout(row_card)
                rl.setContentsMargins(14, 10, 14, 10)
                rl.setSpacing(12)

                st_text = AutoHeightRichText(
                    f"<div style='font-family:Segoe UI,sans-serif;font-size:13.5px;color:#0F172A;'>"
                    f"<b>{slabel})</b> {format_plain_math(str(st.get('text', '')))}</div>"
                )
                rl.addWidget(st_text, 1)

                true_btn = QPushButton("Đúng")
                false_btn = QPushButton("Sai")
                for b in (true_btn, false_btn):
                    b.setFixedWidth(68)
                    b.setMinimumHeight(32)
                    b.setCursor(Qt.CursorShape.PointingHandCursor)

                def _apply_tf_styles(val: Any, tb=true_btn, fb=false_btn) -> None:
                    if val is True:
                        tb.setStyleSheet(
                            "background:#ECFDF5;border:1.5px solid #10B981;color:#1F6E4C;border-radius:7px;font-weight:700;"
                        )
                        fb.setStyleSheet(
                            "background:#FFFFFF;border:1px solid #CBD5E1;color:#475569;border-radius:7px;"
                        )
                    elif val is False:
                        tb.setStyleSheet(
                            "background:#FFFFFF;border:1px solid #CBD5E1;color:#475569;border-radius:7px;"
                        )
                        fb.setStyleSheet(
                            "background:#FEF2F2;border:1.5px solid #DC2626;color:#B91C1C;border-radius:7px;font-weight:700;"
                        )
                    else:
                        for b_ in (tb, fb):
                            b_.setStyleSheet(
                                "background:#FFFFFF;border:1px solid #CBD5E1;color:#475569;border-radius:7px;"
                            )

                _apply_tf_styles(cur_map.get(sid))

                def _set_tf(val_bool: bool, st_id=sid, q_id=qid, tb=true_btn, fb=false_btn) -> None:
                    cur = self._answers.get(q_id)
                    m = dict(cur.get("statements") or {}) if isinstance(cur, dict) else {}
                    next_v = None if m.get(st_id) is val_bool else val_bool
                    if next_v is None:
                        m.pop(st_id, None)
                    else:
                        m[st_id] = next_v
                    _apply_tf_styles(next_v, tb, fb)
                    payload = {"statements": m} if m else None
                    self._update_answer(q_id, payload, immediate=True)

                true_btn.clicked.connect(lambda _chk=False, fn=_set_tf: fn(True))
                false_btn.clicked.connect(lambda _chk=False, fn=_set_tf: fn(False))
                rl.addWidget(true_btn)
                rl.addWidget(false_btn)
                self.answer_layout.addWidget(row_card)

        elif qt == "SHORT_ANSWER":
            cur_txt = str(cur_ans.get("text") or "") if isinstance(cur_ans, dict) else ""
            lbl = QLabel("Nhập đáp án trả lời ngắn (hệ thống tự lưu sau khi bạn ngừng gõ):")
            lbl.setStyleSheet("font-size: 12.5px; font-weight: 600; color: #475569;")
            inp = QLineEdit(cur_txt)
            inp.setPlaceholderText("Ví dụ: 12, 3.5, x = 2...")
            inp.setMinimumHeight(40)
            inp.textChanged.connect(
                lambda txt, q_id=qid: self._update_answer(
                    q_id, {"text": txt} if txt.strip() else None, immediate=False
                )
            )
            self.answer_layout.addWidget(lbl)
            self.answer_layout.addWidget(inp)

        elif qt == "FILL_IN_BLANK":
            blank_ids = []
            if isinstance(options, dict) and isinstance(options.get("blankIds"), list):
                blank_ids = [str(b) for b in options["blankIds"]]
            if not blank_ids:
                blank_ids = ["1"]
            cur_blanks = dict(cur_ans.get("blanks") or {}) if isinstance(cur_ans, dict) else {}
            inputs_map: dict[str, QLineEdit] = {}
            for bid in blank_ids:
                row = QHBoxLayout()
                row.setSpacing(10)
                bl_lbl = QLabel(f"Ô trống [{bid}]:")
                bl_lbl.setFixedWidth(96)
                bl_lbl.setStyleSheet("font-size: 13px; font-weight: 600; color: #334155;")
                inp = QLineEdit(str(cur_blanks.get(bid, "")))
                inp.setPlaceholderText(f"Nhập nội dung cho ô [{bid}]")
                inp.setMinimumHeight(38)
                inputs_map[bid] = inp

                def _on_blank_change(_txt: str, q_id=qid, m_inputs=inputs_map) -> None:
                    vals = {k: ed.text() for k, ed in m_inputs.items() if ed.text().strip()}
                    self._update_answer(q_id, {"blanks": vals} if vals else None, immediate=False)

                inp.textChanged.connect(_on_blank_change)
                row.addWidget(bl_lbl)
                row.addWidget(inp, 1)
                self.answer_layout.addLayout(row)

        elif qt == "MATCHING":
            m_opts = options if isinstance(options, dict) else {}
            left_items = m_opts.get("left") or []
            right_items = m_opts.get("right") or []
            cur_pairs = dict(cur_ans.get("pairs") or {}) if isinstance(cur_ans, dict) else {}

            for item in left_items:
                lid = str(item.get("id", ""))
                row_card = QFrame()
                row_card.setObjectName("SubtlePanel")
                rl = QHBoxLayout(row_card)
                rl.setContentsMargins(14, 10, 14, 10)
                rl.setSpacing(12)

                left_rich = AutoHeightRichText(
                    f"<div style='font-family:Segoe UI,sans-serif;font-size:13px;color:#0F172A;'>"
                    f"<b>{lid}.</b> {format_plain_math(str(item.get('text', '')))}</div>"
                )
                rl.addWidget(left_rich, 1)

                arrow = QLabel("→")
                arrow.setStyleSheet("font-size: 15px; font-weight: 700; color: #64748B;")
                rl.addWidget(arrow)

                combo = QComboBox()
                combo.setMinimumWidth(240)
                combo.setMinimumHeight(36)
                combo.addItem("— Chọn ghép đôi —", "")
                sel_idx = 0
                cur_rid = str(cur_pairs.get(lid, ""))
                for idx_r, r_item in enumerate(right_items, start=1):
                    rid = str(r_item.get("id", ""))
                    rtxt = format_unicode_math(str(r_item.get("text", "")))
                    combo.addItem(f"{rid}. {rtxt}", rid)
                    if rid == cur_rid:
                        sel_idx = idx_r
                combo.setCurrentIndex(sel_idx)

                def _on_pair_changed(c_idx: int, left_id=lid, q_id=qid, cb=combo) -> None:
                    rid_val = str(cb.itemData(c_idx) or "")
                    cur = self._answers.get(q_id)
                    p = dict(cur.get("pairs") or {}) if isinstance(cur, dict) else {}
                    if rid_val:
                        p[left_id] = rid_val
                    else:
                        p.pop(left_id, None)
                    self._update_answer(q_id, {"pairs": p} if p else None, immediate=True)

                combo.currentIndexChanged.connect(_on_pair_changed)
                rl.addWidget(combo)
                self.answer_layout.addWidget(row_card)

        elif qt == "ESSAY":
            cur_txt = str(cur_ans.get("text") or "") if isinstance(cur_ans, dict) else ""
            header_e = QHBoxLayout()
            lbl = QLabel("Bài làm tự luận:")
            lbl.setStyleSheet("font-size: 12.5px; font-weight: 600; color: #475569;")
            wc_lbl = QLabel(f"{len(cur_txt.split())} từ · {len(cur_txt)} ký tự")
            wc_lbl.setStyleSheet("font-size: 12px; color: #64748B;")
            header_e.addWidget(lbl)
            header_e.addStretch(1)
            header_e.addWidget(wc_lbl)
            self.answer_layout.addLayout(header_e)

            editor = QPlainTextEdit(cur_txt)
            editor.setPlaceholderText("Trình bày lời giải chi tiết của bạn tại đây...")
            editor.setMinimumHeight(180)

            def _on_essay_changed(ed=editor, w_lbl=wc_lbl, q_id=qid) -> None:
                t = ed.toPlainText()
                words = len(t.split()) if t.strip() else 0
                w_lbl.setText(f"{words} từ · {len(t)} ký tự")
                self._update_answer(q_id, {"text": t} if t.strip() else None, immediate=False)

            editor.textChanged.connect(_on_essay_changed)
            self.answer_layout.addWidget(editor)

    def _update_flag_button_style(self, flagged: bool) -> None:
        if flagged:
            self.flag_btn.setText("★ Đã đánh dấu (F)")
            self.flag_btn.setStyleSheet(
                "background:#FFFBEB;border:1px solid #F59E0B;color:#83580D;border-radius:8px;padding:6px 12px;font-weight:700;"
            )
        else:
            self.flag_btn.setText("Đánh dấu xem lại (F)")
            self.flag_btn.setStyleSheet("")

    def _toggle_flag(self) -> None:
        if not self._questions:
            return
        q = self._questions[self._current_idx]
        qid = str(q.get("questionId", ""))
        next_flag = not bool(self._marked.get(qid, False))
        self._marked[qid] = next_flag
        self._update_flag_button_style(next_flag)
        self._refresh_palette_styles()
        self._dispatch_save(qid)

    def _update_answer(self, qid: str, payload: Any, *, immediate: bool) -> None:
        self._answers[qid] = payload
        self._refresh_palette_styles()
        if immediate:
            if qid in self._pending_saves:
                self._pending_saves[qid].stop()
            self._dispatch_save(qid)
        else:
            self.save_status_lbl.setText("Đang soạn...")
            timer = self._pending_saves.get(qid)
            if timer is None:
                timer = QTimer(self)
                timer.setSingleShot(True)
                timer.timeout.connect(lambda q_id=qid: self._dispatch_save(q_id))
                self._pending_saves[qid] = timer
            timer.start(420)

    def _dispatch_save(self, qid: str) -> None:
        if not self._active_exam or not self._session_id:
            return
        seq = self._seq_map.get(qid, 0) + 1
        self._seq_map[qid] = seq
        ans = self._answers.get(qid)
        marked = bool(self._marked.get(qid, False))
        sid = self._session_id

        self.save_status_lbl.setText("Đang lưu...")

        def _work():
            return self.api_client.save_answer(
                sid,
                question_id=qid,
                answer_data=ans,
                is_marked=marked,
                client_seq=seq,
            )

        def _on_ok(_res: dict[str, Any]) -> None:
            now_str = datetime.now().strftime("%H:%M:%S")
            self.save_status_lbl.setText(f"Đã lưu lúc {now_str}")

        def _on_err(exc: Exception) -> None:
            msg = exc.message if isinstance(exc, ApiError) else "Lỗi lưu bài"
            self.save_status_lbl.setText("⚠ Chưa lưu được")
            if isinstance(exc, ApiError) and exc.status_code == 409:
                self._active_exam = False
                self._stop_timers()
                QMessageBox.information(self, "Thông báo phiên thi", msg)
                self.submitted.emit(self._session_id)

        run_async(_work, on_success=_on_ok, on_error=_on_err, parent_guard=self)

    def _flush_pending_saves(self) -> None:
        for qid, timer in list(self._pending_saves.items()):
            if timer.isActive():
                timer.stop()
                self._dispatch_save(qid)

    def _confirm_submit(self) -> None:
        if self._is_submitting or not self._active_exam:
            return
        self._flush_pending_saves()
        total = len(self._questions)
        answered = sum(1 for q in self._questions if _is_answered(q, self._answers.get(str(q.get("questionId", "")))))
        unanswered = total - answered
        flagged = sum(1 for v in self._marked.values() if v)

        detail = (
            f"• Đã trả lời: {answered}/{total} câu\n"
            f"• Chưa trả lời: {unanswered} câu\n"
            f"• Đang đánh dấu: {flagged} câu\n\n"
            "Sau khi nộp bài bạn sẽ không thể chỉnh sửa đáp án. Xác nhận nộp bài?"
        )
        ans = QMessageBox.question(
            self,
            "Xác nhận nộp bài thi",
            detail,
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
            QMessageBox.StandardButton.No,
        )
        if ans == QMessageBox.StandardButton.Yes:
            self._perform_submit(trigger="MANUAL")

    def _perform_submit(self, *, trigger: str) -> None:
        if self._is_submitting:
            return
        self._is_submitting = True
        self._flush_pending_saves()
        self._stop_timers()
        self.submit_top_btn.setEnabled(False)
        self.submit_side_btn.setEnabled(False)
        self.submit_top_btn.setText("Đang chấm...")

        sid = self._session_id
        idem = str(uuid.uuid4())

        def _work():
            return self.api_client.submit_session(sid, trigger=trigger, idempotency_key=idem)

        def _on_ok(_res: dict[str, Any]) -> None:
            self._is_submitting = False
            self._active_exam = False
            self.submit_top_btn.setEnabled(True)
            self.submit_side_btn.setEnabled(True)
            self.submit_top_btn.setText("Nộp bài")
            self.submitted.emit(sid)

        def _on_err(exc: Exception) -> None:
            self._is_submitting = False
            self.submit_top_btn.setEnabled(True)
            self.submit_side_btn.setEnabled(True)
            self.submit_top_btn.setText("Nộp bài")
            msg = exc.message if isinstance(exc, ApiError) else str(exc)
            QMessageBox.warning(self, "Nộp bài thất bại", msg)

        run_async(_work, on_success=_on_ok, on_error=_on_err, parent_guard=self)

    def _request_exit(self) -> None:
        if self._active_exam:
            self._flush_pending_saves()
            ans = QMessageBox.question(
                self,
                "Tạm rời phòng thi",
                "Đáp án đã làm vẫn được lưu trên hệ thống và đồng hồ vẫn tiếp tục đếm giờ.\n"
                "Bạn có muốn quay lại danh mục môn thi?",
                QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
                QMessageBox.StandardButton.No,
            )
            if ans != QMessageBox.StandardButton.Yes:
                return
        self._active_exam = False
        self._stop_timers()
        self.exit_requested.emit()

    def keyPressEvent(self, event: QKeyEvent) -> None:  # type: ignore[override]
        if not self._active_exam or not self._questions:
            super().keyPressEvent(event)
            return
        focus_w = self.focusWidget()
        if isinstance(focus_w, (QLineEdit, QPlainTextEdit, QComboBox)):
            super().keyPressEvent(event)
            return

        key = event.key()
        if key == Qt.Key.Key_Left:
            self._go_question(self._current_idx - 1)
            return
        if key == Qt.Key.Key_Right:
            self._go_question(self._current_idx + 1)
            return
        if key == Qt.Key.Key_F:
            self._toggle_flag()
            return
        if key in (Qt.Key.Key_1, Qt.Key.Key_2, Qt.Key.Key_3, Qt.Key.Key_4):
            q = self._questions[self._current_idx]
            if q.get("questionType") == "SINGLE_CHOICE":
                idx = key - Qt.Key.Key_1
                opts = q.get("options") or []
                if 0 <= idx < len(opts):
                    oid = str(opts[idx].get("id", ""))
                    qid = str(q.get("questionId", ""))
                    self._update_answer(qid, {"selectedOptionId": oid}, immediate=True)
                    self._render_current_question()
                    return
        super().keyPressEvent(event)
