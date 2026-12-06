from __future__ import annotations

from typing import Any

from PyQt6.QtCore import Qt, pyqtSignal
from PyQt6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QPushButton,
    QScrollArea,
    QVBoxLayout,
    QWidget,
)

from desktop.api_client import ApiError, ExamHubApiClient
from desktop.config import format_datetime_vi
from desktop.math_format import match_vi
from desktop.widgets.svg_badge import PillLabel
from desktop.workers import run_async


class HistoryView(QWidget):
    """Displays student's historical exam attempts synced from Supabase."""

    resume_requested = pyqtSignal(str)
    result_requested = pyqtSignal(str)
    login_requested = pyqtSignal()

    def __init__(self, api_client: ExamHubApiClient, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.api_client = api_client
        self._items: list[dict[str, Any]] = []
        self._filter = "ALL"
        self._search = ""
        self._loading = False
        self._filter_btns: dict[str, QPushButton] = {}

        outer = QVBoxLayout(self)
        outer.setContentsMargins(0, 0, 0, 0)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)
        outer.addWidget(scroll)

        page = QWidget()
        page.setObjectName("WhitePage")
        scroll.setWidget(page)

        root = QVBoxLayout(page)
        root.setContentsMargins(0, 0, 0, 32)
        root.setSpacing(0)

        header = QFrame()
        header.setObjectName("HeaderBand")
        hl = QVBoxLayout(header)
        hl.setContentsMargins(32, 24, 32, 22)
        hl.setSpacing(4)
        t = QLabel("Lịch sử thi & kết quả")
        t.setObjectName("PageTitle")
        sub = QLabel("Theo dõi các lượt làm bài, điểm số và tiếp tục phiên thi chưa hoàn tất.")
        sub.setObjectName("MutedText")
        hl.addWidget(t)
        hl.addWidget(sub)
        root.addWidget(header)

        body = QWidget()
        bl = QVBoxLayout(body)
        bl.setContentsMargins(32, 20, 32, 0)
        bl.setSpacing(14)

        ctrl = QHBoxLayout()
        seg = QFrame()
        seg.setStyleSheet(
            "background-color: #F7F7FC; border: 1.5px solid #ECE8F2; border-radius: 12px;"
        )
        sl = QHBoxLayout(seg)
        sl.setContentsMargins(4, 4, 4, 4)
        sl.setSpacing(4)
        for key, lbl in [("ALL", "Tất cả"), ("IN_PROGRESS", "Đang làm"), ("COMPLETED", "Đã nộp")]:
            btn = QPushButton(lbl)
            btn.setObjectName("SegmentButtonActive" if key == "ALL" else "SegmentButton")
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(lambda _chk=False, k=key: self._set_filter(k))
            self._filter_btns[key] = btn
            sl.addWidget(btn)
        ctrl.addWidget(seg)
        ctrl.addStretch(1)

        self.search_input = QLineEdit()
        self.search_input.setPlaceholderText("Tìm theo tên đề hoặc môn...")
        self.search_input.setClearButtonEnabled(True)
        self.search_input.setFixedWidth(250)
        self.search_input.setMinimumHeight(34)
        self.search_input.textChanged.connect(self._on_search)
        ctrl.addWidget(self.search_input)
        bl.addLayout(ctrl)

        self.list_host = QWidget()
        self.list_layout = QVBoxLayout(self.list_host)
        self.list_layout.setContentsMargins(0, 0, 0, 0)
        self.list_layout.setSpacing(0)
        bl.addWidget(self.list_host)
        bl.addStretch(1)

        root.addWidget(body)

    def refresh(self, *, force_fresh: bool = False) -> None:
        gen = getattr(self, "_req_gen", 0) + 1
        self._req_gen = gen

        cached = None if force_fresh else self.api_client.peek_history()
        if cached is not None:
            self._loading = False
            self._items = cached
            self._render()
            if self.api_client.history_is_fresh(max_age=10.0):
                return
        else:
            self._loading = True
            self._clear_layout(self.list_layout)
            lbl = QLabel("Đang tải lịch sử bài thi...")
            lbl.setObjectName("MutedText")
            self.list_layout.addWidget(lbl)

        def _work():
            return self.api_client.get_history(force_fresh=force_fresh)

        def _on_ok(items: list[dict[str, Any]]) -> None:
            if getattr(self, "_req_gen", 0) != gen:
                return
            self._loading = False
            fresh = items or []
            if cached is None or fresh != self._items:
                self._items = fresh
                self._render()

        def _on_err(exc: Exception) -> None:
            if getattr(self, "_req_gen", 0) != gen:
                return
            self._loading = False
            if cached is None:
                self._items = []
                if isinstance(exc, ApiError) and exc.status_code == 401:
                    self._render_unauthenticated()
                else:
                    self._clear_layout(self.list_layout)
                    msg = exc.message if isinstance(exc, ApiError) else str(exc)
                    err = QLabel(f"Lỗi tải lịch sử: {msg}")
                    err.setStyleSheet("color:#B91C1C;font-size:13px;")
                    self.list_layout.addWidget(err)

        run_async(_work, on_success=_on_ok, on_error=_on_err, parent_guard=self)

    def _set_filter(self, key: str) -> None:
        self._filter = key
        for k, btn in self._filter_btns.items():
            btn.setObjectName("SegmentButtonActive" if k == key else "SegmentButton")
            btn.style().unpolish(btn)
            btn.style().polish(btn)
        self._render()

    def _on_search(self, txt: str) -> None:
        self._search = txt.strip().lower()
        self._render()

    def _clear_layout(self, layout) -> None:
        while layout.count():
            item = layout.takeAt(0)
            w = item.widget()
            if w is not None:
                w.deleteLater()
            elif item.layout() is not None:
                self._clear_layout(item.layout())

    def _render_unauthenticated(self) -> None:
        self._clear_layout(self.list_layout)
        box = QFrame()
        box.setObjectName("HairlineCard")
        bl = QVBoxLayout(box)
        bl.setContentsMargins(24, 34, 24, 34)
        bl.setSpacing(10)
        t = QLabel("Đăng nhập để xem lịch sử làm bài")
        t.setAlignment(Qt.AlignmentFlag.AlignCenter)
        t.setStyleSheet("font-size:15px;font-weight:700;color:#0F172A;")
        d = QLabel("Các bài thi bạn đã nộp trên trình duyệt hoặc ứng dụng Python đều được lưu trên Supabase.")
        d.setAlignment(Qt.AlignmentFlag.AlignCenter)
        d.setStyleSheet("font-size:13px;color:#64748B;")
        btn = QPushButton("Đăng nhập ngay")
        btn.setObjectName("PrimaryButton")
        btn.setCursor(Qt.CursorShape.PointingHandCursor)
        btn.clicked.connect(self.login_requested.emit)
        bl.addWidget(t)
        bl.addWidget(d)
        wrap = QHBoxLayout()
        wrap.addStretch(1)
        wrap.addWidget(btn)
        wrap.addStretch(1)
        bl.addLayout(wrap)
        self.list_layout.addWidget(box)

    def _render(self) -> None:
        self._clear_layout(self.list_layout)
        rows = []
        for r in self._items:
            st = str(r.get("sessionStatus", ""))
            if self._filter == "IN_PROGRESS" and st != "IN_PROGRESS":
                continue
            if self._filter == "COMPLETED" and st == "IN_PROGRESS":
                continue
            if self._search:
                hay = f"{r.get('examTitle', '')} {r.get('subjectName', '')}"
                if not match_vi(hay, self._search):
                    continue
            rows.append(r)

        if not rows:
            box = QFrame()
            box.setObjectName("HairlineCard")
            bl = QVBoxLayout(box)
            bl.setContentsMargins(24, 34, 24, 34)
            t = QLabel("Chưa có lượt làm bài phù hợp")
            t.setAlignment(Qt.AlignmentFlag.AlignCenter)
            t.setStyleSheet("font-size:15px;font-weight:700;color:#0F172A;")
            bl.addWidget(t)
            self.list_layout.addWidget(box)
            return

        ledger = QFrame()
        ledger.setObjectName("HairlineLedger")
        ll = QVBoxLayout(ledger)
        ll.setContentsMargins(0, 0, 0, 0)
        ll.setSpacing(0)

        for idx, r in enumerate(rows):
            is_last = idx == len(rows) - 1
            row = QFrame()
            row.setObjectName("LedgerRowLast" if is_last else "LedgerRow")
            rl = QHBoxLayout(row)
            rl.setContentsMargins(20, 15, 20, 15)
            rl.setSpacing(14)

            info = QVBoxLayout()
            info.setSpacing(5)
            pills = QHBoxLayout()
            pills.setSpacing(6)
            st = str(r.get("sessionStatus", ""))
            if st == "IN_PROGRESS":
                pills.addWidget(PillLabel("Đang làm dở", "warning"))
            else:
                pills.addWidget(PillLabel("Đã nộp", "emerald"))
            pills.addWidget(PillLabel(str(r.get("subjectName", "")), "neutral"))
            pills.addWidget(PillLabel(f"Lượt #{r.get('attemptNumber', 1)}", "neutral"))
            pills.addStretch(1)
            info.addLayout(pills)

            title = QLabel(str(r.get("examTitle", "")))
            title.setStyleSheet("font-size:14.5px;font-weight:700;color:#0F172A;")
            info.addWidget(title)

            meta = QLabel(
                f"Bắt đầu: {format_datetime_vi(r.get('startedAt'))}   ·   "
                f"Nộp bài: {format_datetime_vi(r.get('submittedAt'))}"
            )
            meta.setObjectName("SubtleMeta")
            info.addWidget(meta)
            rl.addLayout(info, 1)

            if r.get("canViewResult") and r.get("totalScore") is not None:
                sc = QLabel(f"{r['totalScore']} / {r['maxScore']} đ")
                sc.setStyleSheet(
                    "font-family:Consolas,monospace;font-size:15px;font-weight:700;color:#DC2626;margin-right:8px;"
                )
                rl.addWidget(sc)

            sid = str(r.get("sessionId", ""))
            if st == "IN_PROGRESS":
                btn = QPushButton("Tiếp tục làm bài")
                btn.setObjectName("PrimaryButton")
                btn.setCursor(Qt.CursorShape.PointingHandCursor)
                btn.clicked.connect(lambda _chk=False, s_=sid: self.resume_requested.emit(s_))
                rl.addWidget(btn)
            else:
                btn = QPushButton("Xem kết quả")
                btn.setObjectName("SecondaryButton")
                btn.setCursor(Qt.CursorShape.PointingHandCursor)
                btn.clicked.connect(lambda _chk=False, s_=sid: self.result_requested.emit(s_))
                rl.addWidget(btn)

            ll.addWidget(row)

        self.list_layout.addWidget(ledger)
