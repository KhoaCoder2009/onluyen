from __future__ import annotations

from typing import Any

from PyQt6.QtCore import Qt
from PyQt6.QtGui import QIcon
from PyQt6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QLabel,
    QMainWindow,
    QMessageBox,
    QPushButton,
    QStackedWidget,
    QVBoxLayout,
    QWidget,
)

from desktop.api_client import ExamHubApiClient
from desktop.rust_bridge import RUST_ENABLED
from desktop.server_manager import BackendServerManager
from desktop.theme import create_brand_icon, subject_icon_pixmap
from desktop.views.admin_view import AdminView
from desktop.views.exam_lobby_view import ExamLobbyView
from desktop.views.exam_room_view import ExamRoomView
from desktop.views.history_view import HistoryView
from desktop.views.result_view import ResultView
from desktop.views.subject_detail_view import SubjectDetailView
from desktop.views.subjects_view import SubjectsView
from desktop.widgets.login_dialog import LoginDialog
from desktop.widgets.svg_badge import make_brand_lockup
from desktop.workers import run_async


class ExamHubMainWindow(QMainWindow):
    """Top-level desktop workstation shell connecting sidebar nav, stacked views, and Supabase sync."""

    def __init__(
        self,
        api_client: ExamHubApiClient,
        server_manager: BackendServerManager,
    ) -> None:
        super().__init__()
        self.api_client = api_client
        self.server_manager = server_manager
        self._user: dict[str, Any] | None = None
        self._active_subject_slug: str = ""
        self._rail_subject_btns: dict[str, QPushButton] = {}

        self.setWindowTitle("ExamHub Studio — Không gian thi trực tuyến")
        self.setWindowIcon(create_brand_icon())
        self.resize(1320, 840)
        self.setMinimumSize(1020, 660)

        central = QWidget()
        central.setObjectName("CentralCanvas")
        self.setCentralWidget(central)

        root = QHBoxLayout(central)
        root.setContentsMargins(0, 0, 0, 0)
        root.setSpacing(0)

        # Left Navigation Rail (244px)
        self.sidebar = QFrame()
        self.sidebar.setObjectName("SidebarRail")
        self.sidebar.setFixedWidth(244)
        sb = QVBoxLayout(self.sidebar)
        sb.setContentsMargins(14, 16, 14, 16)
        sb.setSpacing(10)

        # Brand Header Card
        brand_card = QFrame()
        brand_card.setObjectName("BrandRailCard")
        brand_card.setStyleSheet(
            "QFrame#BrandRailCard { background-color:#F7F7FC; border:1.5px solid #ECE8F2; "
            "border-radius:14px; }"
        )
        bc_layout = QVBoxLayout(brand_card)
        bc_layout.setContentsMargins(10, 9, 10, 9)
        bc_layout.addWidget(
            make_brand_lockup(icon_size=40, title_px=15, subtitle="Không gian luyện thi")
        )
        sb.addWidget(brand_card)

        sb.addSpacing(4)

        # Primary nav
        self.nav_subjects_btn = QPushButton("Danh mục môn thi")
        self.nav_subjects_btn.setObjectName("NavButtonActive")
        self.nav_subjects_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.nav_subjects_btn.clicked.connect(self.open_subjects)
        sb.addWidget(self.nav_subjects_btn)

        self.nav_history_btn = QPushButton("Lịch sử làm bài")
        self.nav_history_btn.setObjectName("NavButton")
        self.nav_history_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.nav_history_btn.clicked.connect(self.open_history)
        sb.addWidget(self.nav_history_btn)

        self.nav_admin_btn = QPushButton("Quản trị hệ thống")
        self.nav_admin_btn.setObjectName("NavButton")
        self.nav_admin_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.nav_admin_btn.clicked.connect(self.open_admin)
        self.nav_admin_btn.hide()
        sb.addWidget(self.nav_admin_btn)

        sb.addSpacing(6)
        rail_hdr = QLabel("MÔN THI TRỰC TUYẾN")
        rail_hdr.setObjectName("SidebarSectionLabel")
        sb.addWidget(rail_hdr)

        self.rail_subjects_host = QWidget()
        self.rail_subjects_layout = QVBoxLayout(self.rail_subjects_host)
        self.rail_subjects_layout.setContentsMargins(0, 0, 0, 0)
        self.rail_subjects_layout.setSpacing(2)
        sb.addWidget(self.rail_subjects_host)

        sb.addStretch(1)

        # Engine & connection status pills + refresh
        if RUST_ENABLED:
            rust_lbl = QLabel("⚡ Rust Core · Tăng tốc Native")
            rust_lbl.setStyleSheet(
                "background-color:#FFF1C9; border:1.5px solid #F6E0A2; color:#83580D; "
                "border-radius:10px; padding:4px 10px; font-size:11px; font-weight:700;"
            )
            sb.addWidget(rust_lbl)

        conn_row = QHBoxLayout()
        conn_row.setSpacing(6)
        self.conn_label = QLabel("● Đang kết nối Supabase")
        self.conn_label.setStyleSheet("font-size:11.5px;font-weight:600;color:#1F6E4C;")
        conn_row.addWidget(self.conn_label, 1)

        refresh_btn = QPushButton("Đồng bộ")
        refresh_btn.setObjectName("LinkButton")
        refresh_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        refresh_btn.clicked.connect(lambda: self.refresh_all(force=True))
        conn_row.addWidget(refresh_btn)
        sb.addLayout(conn_row)

        # Account card
        self.account_card = QFrame()
        self.account_card.setStyleSheet(
            "background-color: #FFF9F5; border: 1.5px solid #ECE8F2; border-radius: 14px;"
        )
        ac = QVBoxLayout(self.account_card)
        ac.setContentsMargins(12, 10, 12, 10)
        ac.setSpacing(6)
        self.user_name_lbl = QLabel("Khách (Chưa đăng nhập)")
        self.user_name_lbl.setStyleSheet("font-size:12.5px;font-weight:700;color:#303247;border:none;")
        self.user_name_lbl.setWordWrap(True)
        self.user_meta_lbl = QLabel("Đăng nhập để dự thi & lưu điểm")
        self.user_meta_lbl.setStyleSheet("font-size:11px;color:#6E7085;border:none;")
        self.user_meta_lbl.setWordWrap(True)
        self.auth_btn = QPushButton("Đăng nhập")
        self.auth_btn.setObjectName("SecondaryButton")
        self.auth_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.auth_btn.clicked.connect(self._on_auth_btn)
        ac.addWidget(self.user_name_lbl)
        ac.addWidget(self.user_meta_lbl)
        ac.addWidget(self.auth_btn)
        sb.addWidget(self.account_card)

        root.addWidget(self.sidebar)

        # Stacked Views
        self.stack = QStackedWidget()
        root.addWidget(self.stack, 1)

        self.subjects_view = SubjectsView(api_client)
        self.subject_detail_view = SubjectDetailView(api_client)
        self.exam_lobby_view = ExamLobbyView(api_client)
        self.exam_room_view = ExamRoomView(api_client)
        self.result_view = ResultView(api_client)
        self.history_view = HistoryView(api_client)
        self.admin_view = AdminView(api_client)

        self.stack.addWidget(self.subjects_view)
        self.stack.addWidget(self.subject_detail_view)
        self.stack.addWidget(self.exam_lobby_view)
        self.stack.addWidget(self.exam_room_view)
        self.stack.addWidget(self.result_view)
        self.stack.addWidget(self.history_view)
        self.stack.addWidget(self.admin_view)

        # Wire navigation signals
        self.subjects_view.subject_selected.connect(self.open_subject_detail)
        self.subjects_view.exam_selected.connect(self.open_exam_lobby)
        self.subjects_view.login_requested.connect(self.open_login_dialog)

        self.subject_detail_view.back_requested.connect(self.open_subjects)
        self.subject_detail_view.subject_switched.connect(self.open_subject_detail)
        self.subject_detail_view.exam_selected.connect(
            lambda eid: self.open_exam_lobby(eid, "")
        )
        self.subject_detail_view.result_requested.connect(self.open_result)
        self.subject_detail_view.resume_requested.connect(self.open_exam_room)

        self.exam_lobby_view.back_to_subject.connect(self.open_subject_detail)
        self.exam_lobby_view.session_started.connect(self.open_exam_room)
        self.exam_lobby_view.login_requested.connect(self.open_login_dialog)

        self.exam_room_view.submitted.connect(self.open_result)
        self.exam_room_view.exit_requested.connect(self.open_subjects)

        self.result_view.back_to_history.connect(self.open_history)
        self.result_view.back_to_subjects.connect(self.open_subjects)

        self.history_view.resume_requested.connect(self.open_exam_room)
        self.history_view.result_requested.connect(self.open_result)
        self.history_view.login_requested.connect(self.open_login_dialog)

        self.admin_view.result_requested.connect(self.open_result)

        self.refresh_all()

    def refresh_all(self, force: bool = False) -> None:
        if force:
            self.api_client.invalidate_cache()
        self._load_user()
        self._load_rail_subjects(force_fresh=force)
        cur = self.stack.currentWidget()
        if cur is self.subjects_view:
            self.subjects_view.refresh(force_fresh=force)
        elif cur is self.subject_detail_view:
            self.subject_detail_view.refresh(force_fresh=force)
        elif cur is self.exam_lobby_view:
            self.exam_lobby_view.refresh(force_fresh=force)
        elif cur is self.history_view:
            self.history_view.refresh(force_fresh=force)
        elif cur is self.admin_view:
            self.admin_view.refresh(force=force)

    def _load_user(self) -> None:
        def _work():
            return self.api_client.get_me()

        def _ok(user: dict[str, Any] | None) -> None:
            self._set_user_state(user)

        run_async(_work, on_success=_ok, parent_guard=self)

    def _load_rail_subjects(self, *, force_fresh: bool = False) -> None:
        prewarm_gen = getattr(self, "_prewarm_gen", 0) + 1
        self._prewarm_gen = prewarm_gen

        def _work():
            return self.api_client.get_subjects(force_fresh=force_fresh)

        def _ok(subjects: list[dict[str, Any]]) -> None:
            self.conn_label.setText("● Supabase Online")
            self.conn_label.setStyleSheet("font-size:11.5px;font-weight:600;color:#1F6E4C;")
            self._rebuild_rail_subjects(subjects)
            if subjects:
                slugs = [str(s.get("slug", "")) for s in subjects if s.get("slug")]

                def _prewarm() -> None:
                    for sl in slugs:
                        if getattr(self, "_prewarm_gen", 0) != prewarm_gen:
                            break
                        if self.api_client.peek_subject_detail(sl, status="ALL", grade="", exam_type="") is None:
                            try:
                                self.api_client.get_subject_detail(sl, status="ALL", grade="", exam_type="")
                            except Exception:
                                pass

                run_async(_prewarm, parent_guard=self)

        def _err(_exc: Exception) -> None:
            self.conn_label.setText("● Mất kết nối")
            self.conn_label.setStyleSheet("font-size:11.5px;font-weight:600;color:#B91C1C;")

        run_async(_work, on_success=_ok, on_error=_err, parent_guard=self)

    def _rebuild_rail_subjects(self, subjects: list[dict[str, Any]]) -> None:
        while self.rail_subjects_layout.count():
            item = self.rail_subjects_layout.takeAt(0)
            w = item.widget()
            if w is not None:
                w.deleteLater()
        self._rail_subject_btns.clear()

        for s in subjects:
            slug = str(s.get("slug", ""))
            open_cnt = int(s.get("openExamCount", 0))
            txt = f"{s.get('name', '')} ({open_cnt})" if open_cnt > 0 else str(s.get("name", ""))
            active = slug == self._active_subject_slug
            btn = QPushButton(txt)
            btn.setObjectName("SubjectRailBtnActive" if active else "SubjectRailBtn")
            btn.setIcon(
                QIcon(
                    subject_icon_pixmap(
                        str(s.get("icon", "book")),
                        size=14,
                        color="#DC2626" if active else "#64748B",
                    )
                )
            )
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(lambda _chk=False, sl=slug: self.open_subject_detail(sl))
            self._rail_subject_btns[slug] = btn
            self.rail_subjects_layout.addWidget(btn)

    def _set_user_state(self, user: dict[str, Any] | None) -> None:
        self._user = user
        is_admin = bool(user and user.get("role") == "ADMIN")
        self.nav_admin_btn.setVisible(is_admin)
        if not is_admin and self.stack.currentWidget() is self.admin_view:
            self.open_subjects()
        if user:
            self.user_name_lbl.setText(str(user.get("fullName", "")))
            role_txt = "Quản trị viên" if is_admin else f"Học sinh · {user.get('className') or ''}"
            self.user_meta_lbl.setText(role_txt.strip(" ·"))
            self.auth_btn.setText("Đăng xuất")
        else:
            self.user_name_lbl.setText("Khách (Chưa đăng nhập)")
            self.user_meta_lbl.setText("Đăng nhập để dự thi & lưu điểm")
            self.auth_btn.setText("Đăng nhập")

    def _on_auth_btn(self) -> None:
        if self._user:
            self.api_client.logout()
            self._set_user_state(None)
            self.refresh_all()
        else:
            self.open_login_dialog()

    def open_login_dialog(self) -> None:
        dlg = LoginDialog(self.api_client, parent=self)
        if dlg.exec() == LoginDialog.DialogCode.Accepted and dlg.logged_in_user:
            self._set_user_state(dlg.logged_in_user)
            self.refresh_all()

    def _sync_sidebar_highlight(self, mode: str, slug: str = "") -> None:
        self._active_subject_slug = slug
        self.nav_subjects_btn.setObjectName(
            "NavButtonActive" if mode in ("subjects", "detail", "lobby") else "NavButton"
        )
        self.nav_history_btn.setObjectName(
            "NavButtonActive" if mode in ("history", "result") else "NavButton"
        )
        self.nav_admin_btn.setObjectName(
            "NavButtonActive" if mode == "admin" else "NavButton"
        )
        for b in (self.nav_subjects_btn, self.nav_history_btn, self.nav_admin_btn):
            b.style().unpolish(b)
            b.style().polish(b)

        for s_slug, btn in self._rail_subject_btns.items():
            active = mode == "detail" and s_slug == slug
            btn.setObjectName("SubjectRailBtnActive" if active else "SubjectRailBtn")
            btn.style().unpolish(btn)
            btn.style().polish(btn)

    def open_subjects(self) -> None:
        self.sidebar.show()
        self._sync_sidebar_highlight("subjects")
        self.stack.setCurrentWidget(self.subjects_view)
        self.subjects_view.refresh()

    def open_subject_detail(self, slug: str) -> None:
        self.sidebar.show()
        self._sync_sidebar_highlight("detail", slug)
        self.stack.setCurrentWidget(self.subject_detail_view)
        self.subject_detail_view.load_subject(slug)

    def open_exam_lobby(self, exam_id: str, prefilled_code: str = "") -> None:
        self.sidebar.show()
        self._sync_sidebar_highlight("lobby")
        self.stack.setCurrentWidget(self.exam_lobby_view)
        self.exam_lobby_view.load_exam(exam_id, prefilled_code=prefilled_code)

    def open_exam_room(self, session_id: str) -> None:
        self.sidebar.hide()
        self.stack.setCurrentWidget(self.exam_room_view)
        self.exam_room_view.load_session(session_id)

    def open_result(self, session_id: str) -> None:
        self.sidebar.show()
        self._sync_sidebar_highlight("result")
        self.stack.setCurrentWidget(self.result_view)
        self.result_view.load_result(session_id)

    def open_history(self) -> None:
        self.sidebar.show()
        self._sync_sidebar_highlight("history")
        self.stack.setCurrentWidget(self.history_view)
        self.history_view.refresh()

    def open_admin(self) -> None:
        if not (self._user and self._user.get("role") == "ADMIN"):
            self.open_login_dialog()
            return
        self.sidebar.show()
        self._sync_sidebar_highlight("admin")
        self.stack.setCurrentWidget(self.admin_view)
        self.admin_view.refresh()

    def closeEvent(self, event) -> None:  # type: ignore[override]
        if self.exam_room_view.is_active_exam:
            ans = QMessageBox.question(
                self,
                "Đang trong phòng thi",
                "Bạn đang có bài thi chưa nộp. Các đáp án đã lưu sẽ giữ nguyên trên máy chủ.\n"
                "Bạn có chắc chắn muốn đóng ExamHub Studio?",
                QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
                QMessageBox.StandardButton.No,
            )
            if ans != QMessageBox.StandardButton.Yes:
                event.ignore()
                return
        self.server_manager.shutdown()
        event.accept()
