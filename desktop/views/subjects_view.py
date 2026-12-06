from __future__ import annotations

from typing import Any

from PyQt6.QtCore import Qt, pyqtSignal
from PyQt6.QtWidgets import (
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
from desktop.config import SUBJECT_GROUPS, get_subject_group
from desktop.math_format import match_vi
from desktop.theme import get_subject_palette, mascot_header_pixmap, subject_geometry_pixmap
from desktop.widgets.svg_badge import (
    PillLabel,
    h_divider,
    make_subject_icon_box,
)
from desktop.workers import run_async


class ClickableSubjectCard(QFrame):
    clicked = pyqtSignal(str)

    def __init__(self, slug: str, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.slug = slug
        self.setObjectName("HairlineCard")
        self.setCursor(Qt.CursorShape.PointingHandCursor)

    def mousePressEvent(self, event) -> None:  # type: ignore[override]
        if event.button() == Qt.MouseButton.LeftButton:
            self.clicked.emit(self.slug)
        super().mousePressEvent(event)


class SubjectsView(QWidget):
    """Architectural hairline directory of all active ExamHub subjects."""

    subject_selected = pyqtSignal(str)
    exam_selected = pyqtSignal(str, str)  # exam_id, prefilled_access_code
    login_requested = pyqtSignal()

    def __init__(self, api_client: ExamHubApiClient, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.api_client = api_client
        self._subjects: list[dict[str, Any]] = []
        self._group_filter = "ALL"
        self._search_text = ""
        self._group_buttons: dict[str, QPushButton] = {}
        self._loading = False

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
        root.setContentsMargins(0, 0, 0, 32)
        root.setSpacing(0)

        # Soft Pastel Welcome Banner inside workspace
        body = QWidget()
        body_layout = QVBoxLayout(body)
        body_layout.setContentsMargins(32, 24, 32, 0)
        body_layout.setSpacing(18)

        header = QFrame()
        header.setObjectName("HeaderBand")
        hb_outer = QHBoxLayout(header)
        hb_outer.setContentsMargins(26, 20, 24, 20)
        hb_outer.setSpacing(20)

        hb_layout = QVBoxLayout()
        hb_layout.setSpacing(6)

        title = QLabel("Chào mừng bạn đến với ExamHub Studio!")
        title.setObjectName("PageTitle")
        hb_layout.addWidget(title)

        sub = QLabel(
            "Chọn môn thi và bắt đầu chinh phục những thử thách. Đồng bộ trực tiếp với hệ thống trực tuyến."
        )
        sub.setObjectName("MutedText")
        sub.setWordWrap(True)
        hb_layout.addWidget(sub)

        self.telemetry_label = QLabel("Đang tải dữ liệu môn thi...")
        self.telemetry_label.setObjectName("SubtleMeta")
        hb_layout.addWidget(self.telemetry_label)
        hb_outer.addLayout(hb_layout, 1)

        mascot_lbl = QLabel()
        mascot_lbl.setFixedSize(204, 136)
        mascot_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
        mascot_lbl.setPixmap(mascot_header_pixmap(204, 136))
        hb_outer.addWidget(mascot_lbl)

        body_layout.addWidget(header)

        # Inline Access-Code Bar
        code_bar = QFrame()
        code_bar.setObjectName("AccessCodeStrip")
        cb_layout = QHBoxLayout(code_bar)
        cb_layout.setContentsMargins(16, 12, 16, 12)
        cb_layout.setSpacing(12)

        cb_text = QVBoxLayout()
        cb_text.setSpacing(2)
        cb_title = QLabel("Vào phòng thi bằng mã dự thi")
        cb_title.setStyleSheet("font-size: 14px; font-weight: 700; color: #303247;")
        cb_hint = QLabel("Dành cho đề thi bảo mật hoặc phòng kiểm tra theo lớp do giáo viên cấp mã")
        cb_hint.setStyleSheet("font-size: 12px; color: #6E7085;")
        cb_text.addWidget(cb_title)
        cb_text.addWidget(cb_hint)
        cb_layout.addLayout(cb_text, 1)

        self.code_input = QLineEdit()
        self.code_input.setPlaceholderText("Nhập mã dự thi")
        self.code_input.setFixedWidth(210)
        self.code_input.setMinimumHeight(38)
        self.code_input.returnPressed.connect(self._verify_code)
        cb_layout.addWidget(self.code_input)

        self.code_btn = QPushButton("Mở đề thi")
        self.code_btn.setObjectName("PrimaryButton")
        self.code_btn.setMinimumHeight(38)
        self.code_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.code_btn.clicked.connect(self._verify_code)
        cb_layout.addWidget(self.code_btn)

        body_layout.addWidget(code_bar)

        # Inline access-code feedback banner
        self.code_feedback = QFrame()
        self.code_feedback.setObjectName("ErrorBanner")
        cf_layout = QHBoxLayout(self.code_feedback)
        cf_layout.setContentsMargins(12, 8, 12, 8)
        self.code_feedback_label = QLabel("")
        self.code_feedback_label.setStyleSheet("color: #9E2F5A; font-size: 12.5px; font-weight: 600;")
        self.code_feedback_label.setWordWrap(True)
        cf_layout.addWidget(self.code_feedback_label, 1)
        self.code_login_btn = QPushButton("Đăng nhập")
        self.code_login_btn.setObjectName("SecondaryButton")
        self.code_login_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.code_login_btn.clicked.connect(self.login_requested.emit)
        self.code_login_btn.hide()
        cf_layout.addWidget(self.code_login_btn)
        self.code_feedback.hide()
        body_layout.addWidget(self.code_feedback)

        # Controls Row: Segmented group filter + Search
        ctrl_row = QHBoxLayout()
        ctrl_row.setSpacing(12)

        seg_box = QFrame()
        seg_box.setStyleSheet(
            "background-color: #F7F7FC; border: 1.5px solid #ECE8F2; border-radius: 13px;"
        )
        seg_layout = QHBoxLayout(seg_box)
        seg_layout.setContentsMargins(4, 4, 4, 4)
        seg_layout.setSpacing(4)

        for key, label in SUBJECT_GROUPS:
            btn = QPushButton(label.replace("&", "&&"))
            btn.setObjectName("SegmentButtonActive" if key == "ALL" else "SegmentButton")
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(lambda _chk=False, k=key: self._set_group(k))
            self._group_buttons[key] = btn
            seg_layout.addWidget(btn)

        ctrl_row.addWidget(seg_box)
        ctrl_row.addStretch(1)

        self.search_input = QLineEdit()
        self.search_input.setPlaceholderText("Tìm nhanh môn thi...")
        self.search_input.setClearButtonEnabled(True)
        self.search_input.setFixedWidth(250)
        self.search_input.setMinimumHeight(36)
        self.search_input.textChanged.connect(self._on_search_changed)
        ctrl_row.addWidget(self.search_input)

        body_layout.addLayout(ctrl_row)

        # Dynamic directory host
        self.directory_host = QWidget()
        self.directory_layout = QVBoxLayout(self.directory_host)
        self.directory_layout.setContentsMargins(0, 0, 0, 0)
        self.directory_layout.setSpacing(14)
        body_layout.addWidget(self.directory_host)

        body_layout.addStretch(1)
        root.addWidget(body)

    def refresh(self, *, force_fresh: bool = False) -> None:
        cached = None if force_fresh else self.api_client.peek_subjects()
        if cached is not None and (not self._subjects or cached != self._subjects):
            self._subjects = cached
            self._update_telemetry(self._subjects)
            self._render_directory()

        if not force_fresh and self._subjects and self.api_client.subjects_is_fresh(max_age=10.0):
            return

        if self._loading and not force_fresh:
            return
        self._loading = True
        if not self._subjects:
            self.telemetry_label.setText("Đang đồng bộ danh mục môn thi từ Supabase...")

        def _fetch():
            return self.api_client.get_subjects(force_fresh=force_fresh)

        def _on_ok(subjects: list[dict[str, Any]]) -> None:
            self._loading = False
            fresh = subjects or []
            changed = fresh != self._subjects
            self._subjects = fresh
            self._update_telemetry(self._subjects)
            if changed or self.directory_layout.count() == 0:
                self._render_directory()

        def _on_err(exc: Exception) -> None:
            self._loading = False
            if not self._subjects:
                msg = exc.message if isinstance(exc, ApiError) else str(exc)
                self.telemetry_label.setText(f"Lỗi tải môn thi: {msg}")

        run_async(_fetch, on_success=_on_ok, on_error=_on_err, parent_guard=self)

    def _update_telemetry(self, subjects: list[dict[str, Any]]) -> None:
        total_open = sum(int(s.get("openExamCount", 0)) for s in subjects)
        total_q = sum(int(s.get("questionCount", 0)) for s in subjects)
        self.telemetry_label.setText(
            f"{len(subjects)} môn thi hoạt động  ·  {total_open} đề đang mở  ·  {total_q} câu hỏi ngân hàng"
        )

    def _set_group(self, key: str) -> None:
        self._group_filter = key
        for k, btn in self._group_buttons.items():
            btn.setObjectName("SegmentButtonActive" if k == key else "SegmentButton")
            btn.style().unpolish(btn)
            btn.style().polish(btn)
        self._render_directory()

    def _on_search_changed(self, text: str) -> None:
        self._search_text = text.strip().lower()
        self._render_directory()

    def _verify_code(self) -> None:
        code = self.code_input.text().strip().upper()
        if not code:
            self.code_feedback_label.setText("Vui lòng nhập mã dự thi.")
            self.code_login_btn.hide()
            self.code_feedback.show()
            return

        self.code_feedback.hide()
        self.code_btn.setEnabled(False)
        self.code_btn.setText("Đang kiểm tra...")

        def _call():
            return self.api_client.verify_access_code(code)

        def _on_ok(res: dict[str, Any]) -> None:
            self.code_btn.setEnabled(True)
            self.code_btn.setText("Mở đề thi")
            exam_id = res.get("examId")
            if exam_id:
                self.exam_selected.emit(str(exam_id), code)

        def _on_err(exc: Exception) -> None:
            self.code_btn.setEnabled(True)
            self.code_btn.setText("Mở đề thi")
            if isinstance(exc, ApiError) and exc.status_code == 401:
                self.code_feedback_label.setText(
                    "Vui lòng đăng nhập tài khoản học sinh để xác thực mã dự thi."
                )
                self.code_login_btn.show()
            else:
                msg = exc.message if isinstance(exc, ApiError) else str(exc)
                self.code_feedback_label.setText(msg)
                self.code_login_btn.hide()
            self.code_feedback.show()

        run_async(_call, on_success=_on_ok, on_error=_on_err, parent_guard=self)

    def _clear_layout(self, layout) -> None:
        while layout.count():
            item = layout.takeAt(0)
            w = item.widget()
            if w is not None:
                w.deleteLater()
            elif item.layout() is not None:
                self._clear_layout(item.layout())

    def _filtered_subjects(self) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        for s in self._subjects:
            slug = str(s.get("slug", ""))
            g_key, _ = get_subject_group(slug)
            if self._group_filter != "ALL" and g_key != self._group_filter:
                continue
            if self._search_text:
                hay = f"{s.get('name', '')} {s.get('description', '')}"
                if not match_vi(hay, self._search_text):
                    continue
            out.append(s)
        return out

    def _render_directory(self) -> None:
        self._clear_layout(self.directory_layout)
        items = self._filtered_subjects()

        if not items:
            empty = QFrame()
            empty.setObjectName("HairlineCard")
            el = QVBoxLayout(empty)
            el.setContentsMargins(24, 34, 24, 34)
            el.setSpacing(8)
            t = QLabel("Không tìm thấy môn thi phù hợp")
            t.setAlignment(Qt.AlignmentFlag.AlignCenter)
            t.setStyleSheet("font-size: 15px; font-weight: 700; color: #0F172A;")
            d = QLabel("Thử xóa từ khóa tìm kiếm hoặc chọn nhóm Tất cả để xem toàn bộ môn.")
            d.setAlignment(Qt.AlignmentFlag.AlignCenter)
            d.setStyleSheet("font-size: 13px; color: #64748B;")
            reset_btn = QPushButton("Xem tất cả môn")
            reset_btn.setObjectName("SecondaryButton")
            reset_btn.setCursor(Qt.CursorShape.PointingHandCursor)
            reset_btn.clicked.connect(lambda: (self.search_input.clear(), self._set_group("ALL")))
            el.addWidget(t)
            el.addWidget(d)
            btn_wrap = QHBoxLayout()
            btn_wrap.addStretch(1)
            btn_wrap.addWidget(reset_btn)
            btn_wrap.addStretch(1)
            el.addLayout(btn_wrap)
            self.directory_layout.addWidget(empty)
            return

        show_lead = self._group_filter == "ALL" and not self._search_text and len(items) >= 3
        grid_items = items
        if show_lead:
            lead = items[0]
            self.directory_layout.addWidget(self._build_lead_band(lead))
            grid_items = items[1:]

        grid = QGridLayout()
        grid.setHorizontalSpacing(14)
        grid.setVerticalSpacing(14)
        grid.setColumnStretch(0, 1)
        grid.setColumnStretch(1, 1)

        for idx, s in enumerate(grid_items):
            card = self._build_subject_card(s)
            grid.addWidget(card, idx // 2, idx % 2)

        self.directory_layout.addLayout(grid)

    def _build_lead_band(self, s: dict[str, Any]) -> QWidget:
        slug = str(s.get("slug", ""))
        icon = str(s.get("icon", "book"))
        pal = get_subject_palette(icon)
        _, group_label = get_subject_group(slug)
        open_cnt = int(s.get("openExamCount", 0))
        total_cnt = int(s.get("totalExamCount", 0))
        q_cnt = int(s.get("questionCount", 0))
        featured = s.get("featuredExam")

        card = ClickableSubjectCard(slug)
        card.setStyleSheet(
            f"QFrame#HairlineCard {{ background-color: #FFFFFF; border: 1.5px solid {pal['border']}; border-radius: 16px; }}"
            f"QFrame#HairlineCard:hover {{ background-color: {pal['soft']}; border-color: {pal['accent']}; }}"
        )
        card.clicked.connect(self.subject_selected.emit)
        main_row = QHBoxLayout(card)
        main_row.setContentsMargins(24, 20, 24, 20)
        main_row.setSpacing(20)

        left = QVBoxLayout()
        left.setSpacing(10)

        top_meta = QHBoxLayout()
        top_meta.setSpacing(12)
        top_meta.addWidget(make_subject_icon_box(icon, box_size=48, icon_size=26))
        name_col = QVBoxLayout()
        name_col.setSpacing(2)
        title_line = QHBoxLayout()
        title_line.setSpacing(8)
        name_lbl = QLabel(str(s.get("name", "")))
        name_lbl.setStyleSheet("font-size: 20px; font-weight: 800; color: #303247;")
        title_line.addWidget(name_lbl)
        title_line.addWidget(PillLabel(group_label, "neutral"))
        if open_cnt > 0:
            title_line.addWidget(PillLabel(f"{open_cnt} đề đang mở", "emerald"))
        title_line.addStretch(1)
        name_col.addLayout(title_line)
        stats = QLabel(f"{total_cnt} đề thi  ·  {q_cnt} câu hỏi ngân hàng")
        stats.setObjectName("SubtleMeta")
        name_col.addWidget(stats)
        top_meta.addLayout(name_col, 1)
        left.addLayout(top_meta)

        desc = QLabel(str(s.get("description", "")))
        desc.setWordWrap(True)
        desc.setStyleSheet("font-size: 13px; color: #55576A; line-height: 1.45;")
        left.addWidget(desc)

        actions = QHBoxLayout()
        actions.setSpacing(10)
        open_btn = QPushButton(f"Xem đề thi môn {s.get('name', '')} →")
        open_btn.setObjectName("PrimaryButton")
        open_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        open_btn.clicked.connect(lambda _chk=False, sl=slug: self.subject_selected.emit(sl))
        actions.addWidget(open_btn)

        if featured and featured.get("id"):
            f_title = str(featured.get("title", "Vào đề nhanh"))
            if len(f_title) > 42:
                f_title = f_title[:40] + "…"
            f_btn = QPushButton(f"Mở nhanh: {f_title}".replace("&", "&&"))
            f_btn.setObjectName("SecondaryButton")
            f_btn.setCursor(Qt.CursorShape.PointingHandCursor)
            f_btn.clicked.connect(
                lambda _chk=False, eid=str(featured["id"]): self.exam_selected.emit(eid, "")
            )
            actions.addWidget(f_btn)

        actions.addStretch(1)
        left.addLayout(actions)
        main_row.addLayout(left, 1)

        # Illustrated colorful cartoon scene (no overlap)
        geo = QLabel()
        geo.setFixedSize(180, 124)
        geo.setAlignment(Qt.AlignmentFlag.AlignCenter)
        geo.setPixmap(subject_geometry_pixmap(icon, 180, 124))
        main_row.addWidget(geo)

        return card

    def _build_subject_card(self, s: dict[str, Any]) -> QWidget:
        slug = str(s.get("slug", ""))
        icon = str(s.get("icon", "book"))
        pal = get_subject_palette(icon)
        _, group_label = get_subject_group(slug)
        open_cnt = int(s.get("openExamCount", 0))
        total_cnt = int(s.get("totalExamCount", 0))
        q_cnt = int(s.get("questionCount", 0))

        card = ClickableSubjectCard(slug)
        card.setStyleSheet(
            f"QFrame#HairlineCard {{ background-color: #FFFFFF; border: 1.5px solid {pal['border']}; border-radius: 16px; }}"
            f"QFrame#HairlineCard:hover {{ background-color: {pal['soft']}; border-color: {pal['accent']}; }}"
        )
        card.clicked.connect(self.subject_selected.emit)
        layout = QVBoxLayout(card)
        layout.setContentsMargins(18, 16, 18, 16)
        layout.setSpacing(10)

        head = QHBoxLayout()
        head.setSpacing(10)
        head.addWidget(make_subject_icon_box(icon, box_size=46, icon_size=24))

        title_col = QVBoxLayout()
        title_col.setSpacing(2)
        name_lbl = QLabel(str(s.get("name", "")))
        name_lbl.setStyleSheet("font-size: 16px; font-weight: 800; color: #303247;")
        grp_lbl = QLabel(group_label)
        grp_lbl.setStyleSheet(f"font-size: 11.5px; font-weight: 700; color: {pal['ink']};")
        title_col.addWidget(name_lbl)
        title_col.addWidget(grp_lbl)
        head.addLayout(title_col, 1)

        if open_cnt > 0:
            head.addWidget(PillLabel(f"{open_cnt} đang mở", "emerald"))
        else:
            head.addWidget(PillLabel("Chưa mở", "neutral"))
        layout.addLayout(head)

        desc = QLabel(str(s.get("description", "")))
        desc.setWordWrap(True)
        desc.setMinimumHeight(38)
        desc.setStyleSheet("font-size: 12.5px; color: #55576A;")
        layout.addWidget(desc)

        layout.addWidget(h_divider())

        foot = QHBoxLayout()
        stats = QLabel(f"{total_cnt} đề thi  ·  {q_cnt} câu hỏi")
        stats.setObjectName("SubtleMeta")
        foot.addWidget(stats, 1)

        go_btn = QPushButton("Xem đề →")
        go_btn.setStyleSheet(
            f"QPushButton {{ background-color: {pal['bg']}; color: {pal['ink']}; border: none; "
            f"border-radius: 10px; padding: 5px 12px; font-size: 12px; font-weight: 700; }}"
            f"QPushButton:hover {{ background-color: {pal['border']}; }}"
        )
        go_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        go_btn.clicked.connect(lambda _chk=False, sl=slug: self.subject_selected.emit(sl))
        foot.addWidget(go_btn)
        layout.addLayout(foot)

        return card
