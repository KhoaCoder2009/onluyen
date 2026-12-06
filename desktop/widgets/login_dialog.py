from __future__ import annotations

from typing import Any

from PyQt6.QtCore import Qt
from PyQt6.QtWidgets import (
    QCheckBox,
    QDialog,
    QFrame,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QPushButton,
    QVBoxLayout,
    QWidget,
)

from desktop.api_client import ApiError, ExamHubApiClient
from desktop.theme import create_brand_icon
from desktop.widgets.svg_badge import make_brand_lockup
from desktop.workers import run_async


class LoginDialog(QDialog):
    """Native PyQt6 sign-in dialog persisting the authenticated session cookie locally."""

    def __init__(self, api_client: ExamHubApiClient, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.api_client = api_client
        self.logged_in_user: dict[str, Any] | None = None
        self._loading = False

        self.setWindowTitle("Đăng nhập — ExamHub Studio")
        self.setWindowIcon(create_brand_icon())
        self.setModal(True)
        self.setFixedWidth(430)
        self.setStyleSheet("QDialog { background-color: #FFF9F5; }")

        root = QVBoxLayout(self)
        root.setContentsMargins(28, 24, 28, 24)
        root.setSpacing(14)

        # Header lockup
        root.addWidget(
            make_brand_lockup(
                icon_size=48,
                title_px=18,
                subtitle="Đồng bộ tài khoản & bài thi trên Supabase",
            )
        )

        # Error banner (hidden initially)
        self.error_banner = QFrame()
        self.error_banner.setObjectName("ErrorBanner")
        eb_layout = QHBoxLayout(self.error_banner)
        eb_layout.setContentsMargins(12, 9, 12, 9)
        self.error_label = QLabel("")
        self.error_label.setWordWrap(True)
        self.error_label.setStyleSheet("color: #9E2F5A; font-size: 12.5px; font-weight: 600;")
        eb_layout.addWidget(self.error_label)
        self.error_banner.hide()
        root.addWidget(self.error_banner)

        # Account / Email field
        email_lbl = QLabel("Tài khoản / Email")
        email_lbl.setStyleSheet("font-size: 12.5px; font-weight: 700; color: #303247;")
        self.email_input = QLineEdit()
        self.email_input.setPlaceholderText("Nhập tài khoản (vd: admin, tdka)")
        self.email_input.setMinimumHeight(40)
        root.addWidget(email_lbl)
        root.addWidget(self.email_input)

        # Password field + toggle visibility
        pw_lbl = QLabel("Mật khẩu")
        pw_lbl.setStyleSheet("font-size: 12.5px; font-weight: 700; color: #303247;")
        root.addWidget(pw_lbl)

        pw_row = QHBoxLayout()
        pw_row.setSpacing(6)
        self.pw_input = QLineEdit()
        self.pw_input.setEchoMode(QLineEdit.EchoMode.Password)
        self.pw_input.setPlaceholderText("Nhập mật khẩu")
        self.pw_input.setMinimumHeight(38)
        self.pw_input.returnPressed.connect(self._submit)
        pw_row.addWidget(self.pw_input, 1)

        self.toggle_pw_btn = QPushButton("Hiện")
        self.toggle_pw_btn.setObjectName("SecondaryButton")
        self.toggle_pw_btn.setMinimumHeight(38)
        self.toggle_pw_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.toggle_pw_btn.clicked.connect(self._toggle_pw_visibility)
        pw_row.addWidget(self.toggle_pw_btn)
        root.addLayout(pw_row)

        self.remember_cb = QCheckBox("Ghi nhớ phiên đăng nhập trên máy này")
        self.remember_cb.setChecked(True)
        root.addWidget(self.remember_cb)

        # Action row
        btn_row = QHBoxLayout()
        btn_row.setSpacing(10)
        btn_row.setContentsMargins(0, 6, 0, 0)

        self.cancel_btn = QPushButton("Đóng")
        self.cancel_btn.setObjectName("SecondaryButton")
        self.cancel_btn.setMinimumHeight(38)
        self.cancel_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.cancel_btn.clicked.connect(self.reject)

        self.submit_btn = QPushButton("Đăng nhập")
        self.submit_btn.setObjectName("PrimaryButton")
        self.submit_btn.setMinimumHeight(38)
        self.submit_btn.setDefault(True)
        self.submit_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.submit_btn.clicked.connect(self._submit)

        btn_row.addWidget(self.cancel_btn)
        btn_row.addWidget(self.submit_btn, 1)
        root.addLayout(btn_row)

    def _toggle_pw_visibility(self) -> None:
        if self.pw_input.echoMode() == QLineEdit.EchoMode.Password:
            self.pw_input.setEchoMode(QLineEdit.EchoMode.Normal)
            self.toggle_pw_btn.setText("Ẩn")
        else:
            self.pw_input.setEchoMode(QLineEdit.EchoMode.Password)
            self.toggle_pw_btn.setText("Hiện")

    def _set_loading(self, loading: bool) -> None:
        self._loading = loading
        self.email_input.setEnabled(not loading)
        self.pw_input.setEnabled(not loading)
        self.toggle_pw_btn.setEnabled(not loading)
        self.submit_btn.setEnabled(not loading)
        self.submit_btn.setText("Đang xác thực..." if loading else "Đăng nhập")

    def _show_error(self, msg: str) -> None:
        self.error_label.setText(msg)
        self.error_banner.show()

    def _submit(self) -> None:
        if self._loading:
            return
        email = self.email_input.text().strip()
        password = self.pw_input.text()
        if not email:
            self._show_error("Vui lòng nhập tên tài khoản hoặc email.")
            self.email_input.setFocus()
            return
        if not password:
            self._show_error("Vui lòng nhập mật khẩu.")
            self.pw_input.setFocus()
            return

        self.error_banner.hide()
        self._set_loading(True)
        remember = self.remember_cb.isChecked()

        def _do_login():
            return self.api_client.login(email, password, remember=remember)

        def _on_ok(user: dict[str, Any]) -> None:
            self._set_loading(False)
            self.logged_in_user = user
            self.accept()

        def _on_err(exc: Exception) -> None:
            self._set_loading(False)
            msg = exc.message if isinstance(exc, ApiError) else str(exc)
            self._show_error(msg)

        run_async(_do_login, on_success=_on_ok, on_error=_on_err, parent_guard=self)
