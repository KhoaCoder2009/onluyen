from __future__ import annotations

from typing import Any

from PyQt6.QtCore import Qt, pyqtSignal
from PyQt6.QtGui import QIcon
from PyQt6.QtWidgets import (
    QComboBox,
    QFrame,
    QHBoxLayout,
    QLabel,
    QPushButton,
    QScrollArea,
    QVBoxLayout,
    QWidget,
)

from desktop.api_client import ApiError, ExamHubApiClient
from desktop.config import EXAM_STATUS_LABELS, format_datetime_vi, get_subject_group
from desktop.theme import subject_geometry_pixmap, subject_icon_pixmap
from desktop.widgets.svg_badge import (
    PillLabel,
    make_subject_icon_box,
    status_pill_tone,
)
from desktop.workers import run_async

_STATUS_TABS: list[tuple[str, str]] = [
    ("ALL", "Tất cả đề thi"),
    ("OPEN", "Đang mở"),
    ("SCHEDULED", "Sắp diễn ra"),
    ("ENDED", "Đã kết thúc"),
    ("PARTICIPATED", "Đã tham gia"),
    ("NOT_PARTICIPATED", "Chưa tham gia"),
]

_GRADE_OPTIONS: list[tuple[str, str]] = [
    ("", "Mọi khối"),
    ("10", "K10"),
    ("11", "K11"),
    ("12", "K12"),
]


class SubjectDetailView(QWidget):
    """Subject switcher, filtered toolbar, and architectural exam ledger."""

    back_requested = pyqtSignal()
    subject_switched = pyqtSignal(str)
    exam_selected = pyqtSignal(str)
    result_requested = pyqtSignal(str)
    resume_requested = pyqtSignal(str)

    def __init__(self, api_client: ExamHubApiClient, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.api_client = api_client
        self._slug = "toan-hoc"
        self._status_filter = "ALL"
        self._grade_filter = ""
        self._type_filter = ""
        self._loading = False
        self._raw_payload: dict[str, Any] | None = None
        self._status_buttons: dict[str, QPushButton] = {}
        self._grade_buttons: dict[str, QPushButton] = {}

        outer = QVBoxLayout(self)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.setSpacing(0)

        # 1-Click Horizontal Subject Switcher Strip
        switcher_frame = QFrame()
        switcher_frame.setObjectName("SwitcherStrip")
        switcher_frame.setFixedHeight(44)
        sf_layout = QHBoxLayout(switcher_frame)
        sf_layout.setContentsMargins(24, 0, 24, 0)

        switcher_scroll = QScrollArea()
        switcher_scroll.setWidgetResizable(True)
        switcher_scroll.setFrameShape(QFrame.Shape.NoFrame)
        switcher_scroll.setVerticalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        switcher_scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        switcher_scroll.setStyleSheet("background: transparent;")

        self.switcher_host = QWidget()
        self.switcher_host.setStyleSheet("background: transparent;")
        self.switcher_layout = QHBoxLayout(self.switcher_host)
        self.switcher_layout.setContentsMargins(0, 0, 0, 0)
        self.switcher_layout.setSpacing(4)
        switcher_scroll.setWidget(self.switcher_host)
        sf_layout.addWidget(switcher_scroll)
        outer.addWidget(switcher_frame)

        # Main scroll body
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)
        outer.addWidget(scroll, 1)

        page = QWidget()
        page.setObjectName("WhitePage")
        scroll.setWidget(page)
        root = QVBoxLayout(page)
        root.setContentsMargins(0, 0, 0, 32)
        root.setSpacing(0)

        # Subject Header Band
        header = QFrame()
        header.setObjectName("HeaderBand")
        hb_outer = QHBoxLayout(header)
        hb_outer.setContentsMargins(32, 20, 32, 20)
        hb_outer.setSpacing(16)

        hb_left = QVBoxLayout()
        hb_left.setSpacing(10)

        back_btn = QPushButton("← Tất cả môn thi")
        back_btn.setObjectName("LinkButton")
        back_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        back_btn.clicked.connect(self.back_requested.emit)
        hb_left.addWidget(back_btn, alignment=Qt.AlignmentFlag.AlignLeft)

        title_row = QHBoxLayout()
        title_row.setSpacing(14)
        self.icon_box_host = QHBoxLayout()
        self.icon_box_host.setContentsMargins(0, 0, 0, 0)
        title_row.addLayout(self.icon_box_host)

        text_col = QVBoxLayout()
        text_col.setSpacing(3)
        name_line = QHBoxLayout()
        name_line.setSpacing(10)
        self.title_label = QLabel("Đề thi theo môn")
        self.title_label.setObjectName("PageTitle")
        name_line.addWidget(self.title_label)
        self.group_label = QLabel("")
        self.group_label.setStyleSheet("font-size: 12px; font-weight: 700; color: #6E7085;")
        name_line.addWidget(self.group_label)
        name_line.addStretch(1)
        text_col.addLayout(name_line)

        self.desc_label = QLabel("")
        self.desc_label.setObjectName("MutedText")
        self.desc_label.setWordWrap(True)
        text_col.addWidget(self.desc_label)

        self.stats_label = QLabel("Đang tải...")
        self.stats_label.setObjectName("SubtleMeta")
        text_col.addWidget(self.stats_label)

        title_row.addLayout(text_col, 1)
        hb_left.addLayout(title_row)
        hb_outer.addLayout(hb_left, 1)

        self.geo_label = QLabel()
        self.geo_label.setFixedSize(180, 124)
        self.geo_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        hb_outer.addWidget(self.geo_label)
        root.addWidget(header)

        # Toolbar + Ledger
        body = QWidget()
        body_layout = QVBoxLayout(body)
        body_layout.setContentsMargins(32, 20, 32, 0)
        body_layout.setSpacing(14)

        # Status Tabs
        tabs_box = QFrame()
        tabs_box.setStyleSheet(
            "background-color: #F7F7FC; border: 1.5px solid #ECE8F2; border-radius: 12px;"
        )
        tabs_layout = QHBoxLayout(tabs_box)
        tabs_layout.setContentsMargins(4, 4, 4, 4)
        tabs_layout.setSpacing(3)
        for key, label in _STATUS_TABS:
            btn = QPushButton(f"{label} (0)")
            btn.setObjectName("SegmentButtonActive" if key == "ALL" else "SegmentButton")
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(lambda _chk=False, k=key: self._set_status(k))
            self._status_buttons[key] = btn
            tabs_layout.addWidget(btn)
        tabs_layout.addStretch(1)
        body_layout.addWidget(tabs_box)

        # Grade Segmented + Exam Type Combo + Reset
        filter_row = QHBoxLayout()
        filter_row.setSpacing(10)

        grade_box = QFrame()
        grade_box.setStyleSheet(
            "background-color: #F7F7FC; border: 1.5px solid #ECE8F2; border-radius: 12px;"
        )
        grade_layout = QHBoxLayout(grade_box)
        grade_layout.setContentsMargins(4, 4, 4, 4)
        grade_layout.setSpacing(3)
        for val, label in _GRADE_OPTIONS:
            btn = QPushButton(label)
            btn.setObjectName("SegmentButtonActive" if val == "" else "SegmentButton")
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(lambda _chk=False, v=val: self._set_grade(v))
            self._grade_buttons[val] = btn
            grade_layout.addWidget(btn)
        filter_row.addWidget(grade_box)

        self.type_combo = QComboBox()
        self.type_combo.setMinimumWidth(205)
        self.type_combo.setMinimumHeight(34)
        self.type_combo.addItem("Tất cả loại kỳ thi", "")
        self.type_combo.currentIndexChanged.connect(self._on_type_changed)
        filter_row.addWidget(self.type_combo)

        self.reset_btn = QPushButton("Xóa lọc")
        self.reset_btn.setObjectName("GhostButton")
        self.reset_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.reset_btn.clicked.connect(self._reset_filters)
        self.reset_btn.hide()
        filter_row.addWidget(self.reset_btn)

        filter_row.addStretch(1)
        body_layout.addLayout(filter_row)

        # Ledger Host
        self.ledger_host = QWidget()
        self.ledger_layout = QVBoxLayout(self.ledger_host)
        self.ledger_layout.setContentsMargins(0, 0, 0, 0)
        self.ledger_layout.setSpacing(0)
        body_layout.addWidget(self.ledger_host)

        body_layout.addStretch(1)
        root.addWidget(body)

    def load_subject(self, slug: str, *, reset_filters: bool = True) -> None:
        if self._slug != slug:
            self._raw_payload = None
        self._slug = slug
        if reset_filters:
            self._status_filter = "ALL"
            self._grade_filter = ""
            self._type_filter = ""
            self.type_combo.blockSignals(True)
            self.type_combo.setCurrentIndex(0)
            self.type_combo.blockSignals(False)
            self._sync_filter_button_styles()
        self._fetch_subject_detail()

    def refresh(self, *, force_fresh: bool = False) -> None:
        self._fetch_subject_detail(force_fresh=force_fresh)

    def _set_status(self, status_key: str) -> None:
        self._status_filter = status_key
        self._sync_filter_button_styles()
        if self._raw_payload is not None:
            self._apply_payload(
                self._filter_payload(
                    self._raw_payload,
                    self._status_filter,
                    self._grade_filter,
                    self._type_filter,
                )
            )
            return
        self._fetch_subject_detail()

    def _set_grade(self, grade_val: str) -> None:
        self._grade_filter = grade_val
        self._sync_filter_button_styles()
        if self._raw_payload is not None:
            self._apply_payload(
                self._filter_payload(
                    self._raw_payload,
                    self._status_filter,
                    self._grade_filter,
                    self._type_filter,
                )
            )
            return
        self._fetch_subject_detail()

    def _on_type_changed(self, idx: int) -> None:
        val = self.type_combo.itemData(idx)
        self._type_filter = str(val or "")
        self._sync_filter_button_styles()
        if self._raw_payload is not None:
            self._apply_payload(
                self._filter_payload(
                    self._raw_payload,
                    self._status_filter,
                    self._grade_filter,
                    self._type_filter,
                )
            )
            return
        self._fetch_subject_detail()

    def _reset_filters(self) -> None:
        self._status_filter = "ALL"
        self._grade_filter = ""
        self._type_filter = ""
        self.type_combo.blockSignals(True)
        self.type_combo.setCurrentIndex(0)
        self.type_combo.blockSignals(False)
        self._sync_filter_button_styles()
        if self._raw_payload is not None:
            self._apply_payload(
                self._filter_payload(
                    self._raw_payload,
                    self._status_filter,
                    self._grade_filter,
                    self._type_filter,
                )
            )
            return
        self._fetch_subject_detail()

    def _sync_filter_button_styles(self) -> None:
        for k, btn in self._status_buttons.items():
            btn.setObjectName("SegmentButtonActive" if k == self._status_filter else "SegmentButton")
            btn.style().unpolish(btn)
            btn.style().polish(btn)
        for v, btn in self._grade_buttons.items():
            btn.setObjectName("SegmentButtonActive" if v == self._grade_filter else "SegmentButton")
            btn.style().unpolish(btn)
            btn.style().polish(btn)
        has_active = (
            self._status_filter != "ALL" or self._grade_filter != "" or self._type_filter != ""
        )
        self.reset_btn.setVisible(has_active)

    def _filter_payload(
        self,
        raw: dict[str, Any],
        status_filter: str,
        grade_filter: str,
        type_filter: str,
    ) -> dict[str, Any]:
        items = list(raw.get("exams") or [])
        if grade_filter:
            items = [i for i in items if str(i.get("grade", "")) == grade_filter]
        if type_filter:
            items = [i for i in items if str(i.get("examType", "")) == type_filter]

        counts = {
            "ALL": len(items),
            "OPEN": sum(1 for i in items if i.get("effectiveStatus") == "OPEN"),
            "SCHEDULED": sum(1 for i in items if i.get("effectiveStatus") == "SCHEDULED"),
            "ENDED": sum(
                1 for i in items if i.get("effectiveStatus") in ("ENDED", "CLOSED")
            ),
            "PARTICIPATED": sum(1 for i in items if i.get("hasParticipated")),
            "NOT_PARTICIPATED": sum(1 for i in items if not i.get("hasParticipated")),
        }

        if status_filter == "OPEN":
            filtered = [i for i in items if i.get("effectiveStatus") == "OPEN"]
        elif status_filter == "SCHEDULED":
            filtered = [i for i in items if i.get("effectiveStatus") == "SCHEDULED"]
        elif status_filter == "ENDED":
            filtered = [
                i for i in items if i.get("effectiveStatus") in ("ENDED", "CLOSED")
            ]
        elif status_filter == "PARTICIPATED":
            filtered = [i for i in items if i.get("hasParticipated")]
        elif status_filter == "NOT_PARTICIPATED":
            filtered = [i for i in items if not i.get("hasParticipated")]
        else:
            filtered = items

        return {
            **raw,
            "exams": filtered,
            "counts": counts,
        }

    def _paint_placeholder_header(self, slug: str) -> None:
        summary = self.api_client.peek_subject_summary(slug)
        if summary:
            icon_key = str(summary.get("icon", "book"))
            self._clear_layout(self.icon_box_host)
            self.icon_box_host.addWidget(make_subject_icon_box(icon_key, box_size=52, icon_size=28))
            _, grp_label = get_subject_group(slug)
            self.title_label.setText(f"Môn {summary.get('name', '')}")
            self.group_label.setText(grp_label)
            self.desc_label.setText(str(summary.get("description", "")))
            self.geo_label.setPixmap(subject_geometry_pixmap(icon_key, 180, 124))
        else:
            self.title_label.setText("Đề thi theo môn")
            self.group_label.setText("")
            self.desc_label.setText("")
        self.stats_label.setText("Đang tải danh sách đề thi...")
        self._clear_layout(self.ledger_layout)

    def _fetch_subject_detail(self, *, force_fresh: bool = False) -> None:
        slug = self._slug
        st = self._status_filter
        gr = self._grade_filter
        et = self._type_filter
        gen = getattr(self, "_req_gen", 0) + 1
        self._req_gen = gen

        cached = (
            None
            if force_fresh
            else self.api_client.peek_subject_detail(slug, status="ALL", grade="", exam_type="")
        )
        if cached is not None:
            self._loading = False
            self._raw_payload = cached
            self._apply_payload(self._filter_payload(cached, st, gr, et))
            if self.api_client.subject_detail_is_fresh(
                slug, status="ALL", grade="", exam_type="", max_age=10.0
            ):
                return
        else:
            self._loading = True
            if self._raw_payload is None:
                self._paint_placeholder_header(slug)
            else:
                self.stats_label.setText("Đang làm mới danh sách đề thi...")

        def _work():
            return self.api_client.get_subject_detail(
                slug, status="ALL", grade="", exam_type="", force_fresh=force_fresh
            )

        def _on_ok(data: dict[str, Any]) -> None:
            if getattr(self, "_req_gen", 0) != gen:
                return
            self._loading = False
            self._raw_payload = data
            if cached is None or data != cached:
                self._apply_payload(
                    self._filter_payload(
                        data,
                        self._status_filter,
                        self._grade_filter,
                        self._type_filter,
                    )
                )

        def _on_err(exc: Exception) -> None:
            if getattr(self, "_req_gen", 0) != gen:
                return
            self._loading = False
            if cached is None:
                msg = exc.message if isinstance(exc, ApiError) else str(exc)
                self.stats_label.setText(f"Lỗi: {msg}")

        run_async(_work, on_success=_on_ok, on_error=_on_err, parent_guard=self)

    def _clear_layout(self, layout) -> None:
        while layout.count():
            item = layout.takeAt(0)
            w = item.widget()
            if w is not None:
                w.deleteLater()
            elif item.layout() is not None:
                self._clear_layout(item.layout())

    def _apply_payload(self, data: dict[str, Any]) -> None:
        subj = data.get("subject") or {}
        all_subjs = data.get("allSubjects") or []
        counts = data.get("counts") or {}
        exam_types = data.get("examTypes") or []
        exams = data.get("exams") or []

        # Update switcher strip
        self._clear_layout(self.switcher_layout)
        for s in all_subjs:
            s_slug = str(s.get("slug", ""))
            active = s_slug == self._slug
            open_cnt = int(s.get("openExamCount", 0))
            txt = f"{s.get('name', '')} ({open_cnt})" if open_cnt > 0 else str(s.get("name", ""))
            btn = QPushButton(txt)
            btn.setObjectName("SwitcherTabActive" if active else "SwitcherTab")
            btn.setIcon(
                QIcon(
                    subject_icon_pixmap(
                        str(s.get("icon", "book")),
                        size=14,
                        color="#DC2626" if active else "#475569",
                    )
                )
            )
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(lambda _chk=False, sl=s_slug: self.subject_switched.emit(sl))
            self.switcher_layout.addWidget(btn)
        self.switcher_layout.addStretch(1)

        # Update header
        icon_key = str(subj.get("icon", "book"))
        self._clear_layout(self.icon_box_host)
        self.icon_box_host.addWidget(make_subject_icon_box(icon_key, box_size=52, icon_size=28))

        _, grp_label = get_subject_group(self._slug)
        self.title_label.setText(f"Môn {subj.get('name', '')}")
        self.group_label.setText(grp_label)
        self.desc_label.setText(str(subj.get("description", "")))
        self.geo_label.setPixmap(subject_geometry_pixmap(icon_key, 180, 124))

        open_c = int(counts.get("OPEN", 0))
        sched_c = int(counts.get("SCHEDULED", 0))
        all_c = int(counts.get("ALL", 0))
        q_c = int(subj.get("questionCount", 0))
        parts = [f"{open_c} đề đang mở"]
        if sched_c > 0:
            parts.append(f"{sched_c} sắp diễn ra")
        parts.append(f"{all_c} đề thi")
        parts.append(f"{q_c} câu hỏi ngân hàng")
        self.stats_label.setText("   ·   ".join(parts))

        # Update status tab counts
        for key, label in _STATUS_TABS:
            if key in self._status_buttons:
                self._status_buttons[key].setText(f"{label} ({int(counts.get(key, 0))})")

        # Populate exam types cleanly preserving selected value
        self.type_combo.blockSignals(True)
        self.type_combo.clear()
        self.type_combo.addItem("Tất cả loại kỳ thi", "")
        selected_idx = 0
        for idx, et in enumerate(exam_types, start=1):
            self.type_combo.addItem(str(et), str(et))
            if str(et) == self._type_filter:
                selected_idx = idx
        self.type_combo.setCurrentIndex(selected_idx)
        self.type_combo.blockSignals(False)

        self._render_ledger(exams)

    def _render_ledger(self, exams: list[dict[str, Any]]) -> None:
        self._clear_layout(self.ledger_layout)

        if not exams:
            empty = QFrame()
            empty.setObjectName("HairlineCard")
            el = QVBoxLayout(empty)
            el.setContentsMargins(24, 34, 24, 34)
            el.setSpacing(8)
            t = QLabel("Chưa có đề thi phù hợp bộ lọc")
            t.setAlignment(Qt.AlignmentFlag.AlignCenter)
            t.setStyleSheet("font-size: 15px; font-weight: 700; color: #303247;")
            d = QLabel("Thử chuyển sang trạng thái khác hoặc bấm Xóa lọc để xem toàn bộ đề thi.")
            d.setAlignment(Qt.AlignmentFlag.AlignCenter)
            d.setStyleSheet("font-size: 13px; color: #6E7085;")
            el.addWidget(t)
            el.addWidget(d)
            self.ledger_layout.addWidget(empty)
            return

        ledger = QFrame()
        ledger.setObjectName("HairlineLedger")
        ll = QVBoxLayout(ledger)
        ll.setContentsMargins(0, 0, 0, 0)
        ll.setSpacing(0)

        for idx, ex in enumerate(exams):
            is_last = idx == len(exams) - 1
            row = QFrame()
            row.setObjectName("LedgerRowLast" if is_last else "LedgerRow")
            rl = QHBoxLayout(row)
            rl.setContentsMargins(20, 16, 20, 16)
            rl.setSpacing(16)

            info = QVBoxLayout()
            info.setSpacing(6)

            badges = QHBoxLayout()
            badges.setSpacing(6)
            eff = str(ex.get("effectiveStatus", "ENDED"))
            badges.addWidget(PillLabel(EXAM_STATUS_LABELS.get(eff, eff), status_pill_tone(eff)))
            badges.addWidget(PillLabel(f"Khối {ex.get('grade', '')}", "neutral"))
            if ex.get("examType"):
                badges.addWidget(PillLabel(str(ex.get("examType")), "neutral"))
            if ex.get("accessMode") == "ACCESS_CODE":
                badges.addWidget(PillLabel("Cần mã dự thi", "warning"))
            badges.addStretch(1)
            info.addLayout(badges)

            eid = str(ex.get("id", ""))
            title_btn = QPushButton(str(ex.get("title", "")).replace("&", "&&"))
            title_btn.setStyleSheet(
                "QPushButton { border: none; padding: 0px; text-align: left; font-size: 15.5px; "
                "font-weight: 800; color: #303247; background: transparent; }"
                "QPushButton:hover { color: #8175D8; }"
            )
            title_btn.setCursor(Qt.CursorShape.PointingHandCursor)
            title_btn.clicked.connect(lambda _chk=False, id_=eid: self.exam_selected.emit(id_))
            info.addWidget(title_btn, alignment=Qt.AlignmentFlag.AlignLeft)

            q_cnt = int(ex.get("questionCount", 0))
            pts = ex.get("totalPoints", 0)
            dur = int(ex.get("durationMinutes", 0))
            used = int(ex.get("attemptsUsed", 0))
            lim = int(ex.get("attemptLimit", 1))
            start_str = format_datetime_vi(ex.get("examStartAt"))
            end_str = format_datetime_vi(ex.get("examEndAt"))
            meta = QLabel(
                f"{q_cnt} câu · {pts} điểm   ·   {dur} phút   ·   "
                f"Đã làm {used}/{lim} lượt   ·   Mở: {start_str} — Hạn: {end_str}"
            )
            meta.setWordWrap(True)
            meta.setStyleSheet("font-size: 12px; color: #55576A;")
            info.addWidget(meta)

            rl.addLayout(info, 1)

            actions = QHBoxLayout()
            actions.setSpacing(8)

            if ex.get("canViewResult") and ex.get("latestCompletedSessionId"):
                sid = str(ex["latestCompletedSessionId"])
                res_btn = QPushButton("Xem kết quả")
                res_btn.setObjectName("SecondaryButton")
                res_btn.setCursor(Qt.CursorShape.PointingHandCursor)
                res_btn.clicked.connect(lambda _chk=False, s_=sid: self.result_requested.emit(s_))
                actions.addWidget(res_btn)

            det_btn = QPushButton("Xem chi tiết")
            det_btn.setObjectName("SecondaryButton")
            det_btn.setCursor(Qt.CursorShape.PointingHandCursor)
            det_btn.clicked.connect(lambda _chk=False, id_=eid: self.exam_selected.emit(id_))
            actions.addWidget(det_btn)

            if ex.get("activeSessionId"):
                act_sid = str(ex["activeSessionId"])
                cont_btn = QPushButton("Tiếp tục làm bài")
                cont_btn.setObjectName("PrimaryButton")
                cont_btn.setCursor(Qt.CursorShape.PointingHandCursor)
                cont_btn.clicked.connect(
                    lambda _chk=False, s_=act_sid: self.resume_requested.emit(s_)
                )
                actions.addWidget(cont_btn)
            elif eff == "OPEN" and used < lim:
                enter_btn = QPushButton("Vào thi")
                enter_btn.setObjectName("PrimaryButton")
                enter_btn.setCursor(Qt.CursorShape.PointingHandCursor)
                enter_btn.clicked.connect(
                    lambda _chk=False, id_=eid: self.exam_selected.emit(id_)
                )
                actions.addWidget(enter_btn)

            rl.addLayout(actions)
            ll.addWidget(row)

        self.ledger_layout.addWidget(ledger)
