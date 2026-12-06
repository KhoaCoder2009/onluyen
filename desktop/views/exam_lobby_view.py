from __future__ import annotations

from typing import Any

from PyQt6.QtCore import Qt, pyqtSignal
from PyQt6.QtWidgets import (
    QCheckBox,
    QFrame,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QPushButton,
    QScrollArea,
    QVBoxLayout,
    QWidget,
)

from desktop.api_client import ApiError, ExamHubApiClient
from desktop.config import (
    ANSWER_REVIEW_POLICY_LABELS,
    RESULT_POLICY_LABELS,
    format_datetime_vi,
)
from desktop.widgets.svg_badge import PillLabel, h_divider
from desktop.workers import run_async


class ExamLobbyView(QWidget):
    """Pre-exam inspection lobby showing specs, rules, access code input, and eligibility."""

    back_to_subject = pyqtSignal(str)
    session_started = pyqtSignal(str)
    login_requested = pyqtSignal()

    def __init__(self, api_client: ExamHubApiClient, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.api_client = api_client
        self._exam_id = ""
        self._subject_slug = "toan-hoc"
        self._prefilled_code = ""
        self._exam: dict[str, Any] = {}
        self._eligibility: dict[str, Any] = {}
        self._loading = False
        self._starting = False

        outer = QVBoxLayout(self)
        outer.setContentsMargins(0, 0, 0, 0)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)
        outer.addWidget(scroll)

        page = QWidget()
        page.setObjectName("WhitePage")
        scroll.setWidget(page)

        wrap = QVBoxLayout(page)
        wrap.setContentsMargins(32, 24, 32, 32)
        wrap.setSpacing(16)

        # Back link
        self.back_btn = QPushButton("← Quay lại môn thi")
        self.back_btn.setObjectName("LinkButton")
        self.back_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.back_btn.clicked.connect(lambda: self.back_to_subject.emit(self._subject_slug))
        wrap.addWidget(self.back_btn, alignment=Qt.AlignmentFlag.AlignLeft)

        # Header card
        header_card = QFrame()
        header_card.setObjectName("HairlineCard")
        hc = QVBoxLayout(header_card)
        hc.setContentsMargins(24, 22, 24, 22)
        hc.setSpacing(12)

        self.badges_row = QHBoxLayout()
        self.badges_row.setSpacing(6)
        hc.addLayout(self.badges_row)

        self.title_label = QLabel("Đang tải thông tin đề thi...")
        self.title_label.setObjectName("PageTitle")
        self.title_label.setWordWrap(True)
        hc.addWidget(self.title_label)

        self.desc_label = QLabel("")
        self.desc_label.setObjectName("MutedText")
        self.desc_label.setWordWrap(True)
        hc.addWidget(self.desc_label)

        hc.addWidget(h_divider())

        # 4-cell pastel cartoon spec grid
        specs = QGridLayout()
        specs.setHorizontalSpacing(12)
        specs.setVerticalSpacing(8)
        self.spec_labels: dict[str, QLabel] = {}
        spec_defs = [
            ("duration", "Thời gian làm bài", "#EFF8FF", "#BAE6FD", "#0369A1"),
            ("questions", "Số câu hỏi", "#ECFDF5", "#A7F3D0", "#1F6E4C"),
            ("points", "Tổng điểm", "#FFFBEB", "#FDE68A", "#83580D"),
            ("attempts", "Lượt thi còn lại", "#FFF4ED", "#FED7AA", "#C2410C"),
        ]
        for idx, (k, caption, bg, bdr, cap_fg) in enumerate(spec_defs):
            cell = QFrame()
            cell.setObjectName(f"SpecCell_{k}")
            cell.setStyleSheet(
                f"QFrame#SpecCell_{k} {{ background-color: {bg}; border: 2px solid {bdr}; border-radius: 13px; }}"
            )
            cl = QVBoxLayout(cell)
            cl.setContentsMargins(14, 11, 14, 11)
            cl.setSpacing(3)
            cap = QLabel(caption)
            cap.setStyleSheet(f"font-size: 11px; color: {cap_fg}; font-weight: 700; border: none;")
            val = QLabel("—")
            val.setStyleSheet("font-size: 16px; font-weight: 800; color: #303247; border: none;")
            cl.addWidget(cap)
            cl.addWidget(val)
            self.spec_labels[k] = val
            specs.addWidget(cell, 0, idx)
        hc.addLayout(specs)
        wrap.addWidget(header_card)

        # Rules & policies card
        rules_card = QFrame()
        rules_card.setObjectName("HairlineCard")
        rc = QVBoxLayout(rules_card)
        rc.setContentsMargins(24, 20, 24, 20)
        rc.setSpacing(12)

        rc_title = QLabel("Quy chế và cấu hình phòng thi")
        rc_title.setObjectName("SectionTitle")
        rc.addWidget(rc_title)

        self.policy_label = QLabel("")
        self.policy_label.setWordWrap(True)
        self.policy_label.setStyleSheet("font-size: 12.5px; color: #55576A; line-height: 1.5;")
        rc.addWidget(self.policy_label)

        rules_box = QFrame()
        rules_box.setObjectName("SubtlePanel")
        rbl = QVBoxLayout(rules_box)
        rbl.setContentsMargins(14, 12, 14, 12)
        self.rules_label = QLabel("")
        self.rules_label.setWordWrap(True)
        self.rules_label.setStyleSheet("font-size: 13px; color: #1E293B; line-height: 1.5;")
        rbl.addWidget(self.rules_label)
        rc.addWidget(rules_box)

        # Optional Access-Code Input
        self.code_section = QWidget()
        cs_layout = QVBoxLayout(self.code_section)
        cs_layout.setContentsMargins(0, 4, 0, 0)
        cs_layout.setSpacing(6)
        cs_lbl = QLabel("Mã dự thi bắt buộc")
        cs_lbl.setStyleSheet("font-size: 12.5px; font-weight: 700; color: #0F172A;")
        self.code_input = QLineEdit()
        self.code_input.setPlaceholderText("Nhập mã dự thi để vào phòng")
        self.code_input.setMinimumHeight(38)
        self.code_input.setMaximumWidth(320)
        cs_layout.addWidget(cs_lbl)
        cs_layout.addWidget(self.code_input)
        self.code_section.hide()
        rc.addWidget(self.code_section)

        self.ack_cb = QCheckBox(
            "Tôi đã đọc, hiểu rõ quy chế phòng thi và cam kết tự giác hoàn thành bài làm."
        )
        rc.addWidget(self.ack_cb)

        wrap.addWidget(rules_card)

        # Notice Banner (Auth / Ineligible / Resume)
        self.notice_banner = QFrame()
        nb_layout = QHBoxLayout(self.notice_banner)
        nb_layout.setContentsMargins(16, 12, 16, 12)
        nb_layout.setSpacing(12)
        self.notice_label = QLabel("")
        self.notice_label.setWordWrap(True)
        self.notice_label.setStyleSheet("font-size: 13px; font-weight: 600;")
        nb_layout.addWidget(self.notice_label, 1)

        self.notice_action_btn = QPushButton("")
        self.notice_action_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        nb_layout.addWidget(self.notice_action_btn)
        self.notice_banner.hide()
        wrap.addWidget(self.notice_banner)

        # Action footer
        footer = QHBoxLayout()
        footer.setSpacing(12)
        cancel_btn = QPushButton("Quay lại danh sách")
        cancel_btn.setObjectName("SecondaryButton")
        cancel_btn.setMinimumHeight(40)
        cancel_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        cancel_btn.clicked.connect(lambda: self.back_to_subject.emit(self._subject_slug))
        footer.addWidget(cancel_btn)

        footer.addStretch(1)

        self.start_btn = QPushButton("Bắt đầu làm bài")
        self.start_btn.setObjectName("PrimaryButton")
        self.start_btn.setMinimumHeight(40)
        self.start_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.start_btn.clicked.connect(self._on_start_clicked)
        footer.addWidget(self.start_btn)
        wrap.addLayout(footer)
        wrap.addStretch(1)

    def load_exam(self, exam_id: str, prefilled_code: str = "") -> None:
        self._exam_id = exam_id
        self._prefilled_code = prefilled_code
        self.ack_cb.setChecked(False)
        self.notice_banner.hide()
        self.refresh()

    def refresh(self, *, force_fresh: bool = False) -> None:
        if not self._exam_id:
            return
        eid = self._exam_id
        gen = getattr(self, "_req_gen", 0) + 1
        self._req_gen = gen

        cached = None if force_fresh else self.api_client.peek_exam_detail(eid)
        if cached is not None:
            self._loading = False
            self._render(cached)
            if self.api_client.exam_detail_is_fresh(eid, max_age=10.0):
                return
        else:
            self._loading = True
            self.title_label.setText("Đang tải thông tin đề thi...")
            self.start_btn.setEnabled(False)

        def _work():
            return self.api_client.get_exam_detail(eid, force_fresh=force_fresh)

        def _on_ok(data: dict[str, Any]) -> None:
            if getattr(self, "_req_gen", 0) != gen:
                return
            self._loading = False
            if cached is None or data != cached:
                self._render(data)

        def _on_err(exc: Exception) -> None:
            if getattr(self, "_req_gen", 0) != gen:
                return
            self._loading = False
            if cached is None:
                msg = exc.message if isinstance(exc, ApiError) else str(exc)
                self.title_label.setText("Không tải được đề thi")
                self._show_notice("error", msg)

        run_async(_work, on_success=_on_ok, on_error=_on_err, parent_guard=self)

    def _clear_badges(self) -> None:
        while self.badges_row.count():
            item = self.badges_row.takeAt(0)
            w = item.widget()
            if w is not None:
                w.deleteLater()

    def _show_notice(
        self,
        kind: str,
        message: str,
        *,
        btn_text: str | None = None,
        btn_style: str = "SecondaryButton",
        btn_cb=None,
    ) -> None:
        if kind == "success":
            self.notice_banner.setObjectName("SuccessBanner")
            self.notice_label.setStyleSheet("font-size: 13px; font-weight: 600; color: #1F6E4C;")
        elif kind == "warning":
            self.notice_banner.setObjectName("WarningBanner")
            self.notice_label.setStyleSheet("font-size: 13px; font-weight: 600; color: #83580D;")
        else:
            self.notice_banner.setObjectName("ErrorBanner")
            self.notice_label.setStyleSheet("font-size: 13px; font-weight: 600; color: #B91C1C;")
        self.notice_banner.style().unpolish(self.notice_banner)
        self.notice_banner.style().polish(self.notice_banner)
        self.notice_label.setText(message)

        try:
            self.notice_action_btn.clicked.disconnect()
        except Exception:
            pass
        if btn_text and btn_cb:
            self.notice_action_btn.setText(btn_text)
            self.notice_action_btn.setObjectName(btn_style)
            self.notice_action_btn.style().unpolish(self.notice_action_btn)
            self.notice_action_btn.style().polish(self.notice_action_btn)
            self.notice_action_btn.clicked.connect(btn_cb)
            self.notice_action_btn.show()
        else:
            self.notice_action_btn.hide()
        self.notice_banner.show()

    def _render(self, data: dict[str, Any]) -> None:
        ex = data.get("exam") or {}
        elig = data.get("eligibility") or {}
        self._exam = ex
        self._eligibility = elig
        self._subject_slug = str(ex.get("subjectSlug") or "toan-hoc")

        self.back_btn.setText(f"← Quay lại môn {ex.get('subjectName', '')}")
        self._clear_badges()
        self.badges_row.addWidget(PillLabel(str(ex.get("subjectName", "")), "brand"))
        self.badges_row.addWidget(PillLabel(f"Khối {ex.get('grade', '')}", "neutral"))
        if ex.get("examType"):
            self.badges_row.addWidget(PillLabel(str(ex.get("examType")), "neutral"))
        if ex.get("accessMode") == "ACCESS_CODE":
            self.badges_row.addWidget(PillLabel("Yêu cầu mã dự thi", "warning"))
        self.badges_row.addStretch(1)

        self.title_label.setText(str(ex.get("title", "")))
        self.desc_label.setText(
            str(ex.get("description") or "Đọc kỹ quy chế và kiểm tra thời gian trước khi bắt đầu.")
        )

        self.spec_labels["duration"].setText(f"{int(ex.get('durationMinutes', 0))} phút")
        self.spec_labels["questions"].setText(f"{int(ex.get('questionCount', 0))} câu")
        self.spec_labels["points"].setText(f"{ex.get('totalPoints', 0)} điểm")
        used = int(elig.get("attemptsUsed", 0))
        limit = int(elig.get("attemptLimit", ex.get("attemptLimit", 1)))
        self.spec_labels["attempts"].setText(f"{max(0, limit - used)} / {limit} lượt")

        res_pol = RESULT_POLICY_LABELS.get(str(ex.get("resultPolicy", "")), str(ex.get("resultPolicy", "")))
        rev_pol = ANSWER_REVIEW_POLICY_LABELS.get(
            str(ex.get("answerReviewPolicy", "")), str(ex.get("answerReviewPolicy", ""))
        )
        start_at = format_datetime_vi(ex.get("examStartAt"))
        end_at = format_datetime_vi(ex.get("examEndAt"))
        self.policy_label.setText(
            f"• Khung thời gian mở đề: {start_at}  →  {end_at}\n"
            f"• Chính sách công bố điểm: {res_pol}\n"
            f"• Chính sách xem lại đáp án: {rev_pol}"
        )
        self.rules_label.setText(
            str(ex.get("rules") or "Thí sinh không tự ý thoát phiên thi khi chưa nộp bài.")
        )

        need_code = ex.get("accessMode") == "ACCESS_CODE"
        self.code_section.setVisible(need_code)
        if need_code and self._prefilled_code:
            self.code_input.setText(self._prefilled_code)

        active_sid = elig.get("activeSessionId")
        eligible = bool(elig.get("eligible"))
        reason = str(elig.get("reason") or "")

        if active_sid:
            self._show_notice(
                "success",
                "Bạn đang có một phiên làm bài chưa nộp cho đề thi này. Có thể vào làm tiếp ngay.",
                btn_text="Tiếp tục làm bài",
                btn_style="PrimaryButton",
                btn_cb=lambda _chk=False, sid=str(active_sid): self.session_started.emit(sid),
            )
            self.start_btn.setText("Tiếp tục làm bài")
            self.start_btn.setEnabled(True)
            self.ack_cb.setChecked(True)
        elif eligible:
            self.notice_banner.hide()
            self.start_btn.setText("Bắt đầu làm bài")
            self.start_btn.setEnabled(True)
        else:
            is_auth_needed = "đăng nhập" in reason.lower()
            if is_auth_needed:
                self._show_notice(
                    "warning",
                    reason or "Vui lòng đăng nhập tài khoản học sinh để bắt đầu làm bài.",
                    btn_text="Đăng nhập ngay",
                    btn_style="PrimaryButton",
                    btn_cb=self.login_requested.emit,
                )
            else:
                self._show_notice("error", reason or "Bạn hiện chưa đủ điều kiện vào làm bài thi này.")
            self.start_btn.setText("Bắt đầu làm bài")
            self.start_btn.setEnabled(False)

    def _on_start_clicked(self) -> None:
        if self._starting:
            return
        active_sid = self._eligibility.get("activeSessionId")
        if active_sid:
            self.session_started.emit(str(active_sid))
            return

        if not self.ack_cb.isChecked():
            self._show_notice(
                "warning",
                "Vui lòng tích chọn xác nhận đã đọc và đồng ý quy chế phòng thi trước khi bắt đầu.",
            )
            return

        code = self.code_input.text().strip() if self.code_section.isVisible() else None
        if self.code_section.isVisible() and not code:
            self._show_notice("warning", "Đề thi này yêu cầu nhập mã dự thi.")
            self.code_input.setFocus()
            return

        self._starting = True
        self.start_btn.setEnabled(False)
        self.start_btn.setText("Đang khởi tạo phòng thi...")

        eid = self._exam_id

        def _work():
            return self.api_client.start_exam(eid, acknowledged_rules=True, access_code=code)

        def _on_ok(res: dict[str, Any]) -> None:
            self._starting = False
            self.start_btn.setEnabled(True)
            self.start_btn.setText("Bắt đầu làm bài")
            sid = res.get("sessionId")
            if sid:
                self.session_started.emit(str(sid))

        def _on_err(exc: Exception) -> None:
            self._starting = False
            self.start_btn.setEnabled(True)
            self.start_btn.setText("Bắt đầu làm bài")
            if isinstance(exc, ApiError) and exc.status_code == 401:
                self._show_notice(
                    "warning",
                    exc.message,
                    btn_text="Đăng nhập ngay",
                    btn_style="PrimaryButton",
                    btn_cb=self.login_requested.emit,
                )
            else:
                msg = exc.message if isinstance(exc, ApiError) else str(exc)
                self._show_notice("error", msg)

        run_async(_work, on_success=_on_ok, on_error=_on_err, parent_guard=self)
