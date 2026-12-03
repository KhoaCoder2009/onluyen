from __future__ import annotations

import argparse
import ctypes
import json
import os
import sys
import threading
from pathlib import Path
from typing import Any

from PyQt6.QtCore import Qt, QTimer, pyqtSignal, pyqtSlot
from PyQt6.QtWidgets import (
    QApplication,
    QDialog,
    QHBoxLayout,
    QLabel,
    QProgressBar,
    QPushButton,
    QVBoxLayout,
)

from desktop.api_client import ExamHubApiClient
from desktop.config import PROJECT_ROOT, load_config, setup_logging
from desktop.server_manager import BackendServerManager
from desktop.theme import APP_STYLESHEET, create_brand_icon
from desktop.views.main_window import ExamHubMainWindow
from desktop.widgets.login_dialog import LoginDialog
from desktop.widgets.svg_badge import make_brand_lockup


class BootSplashDialog(QDialog):
    """Minimal splash progress window displayed only when booting the local backend."""

    status_changed = pyqtSignal(str)
    boot_finished = pyqtSignal(bool)

    def __init__(self, server_manager: BackendServerManager) -> None:
        super().__init__()
        self.server_manager = server_manager
        self._ok = False
        self.setWindowTitle("Khởi động ExamHub Studio")
        self.setWindowIcon(create_brand_icon())
        self.setFixedSize(430, 186)
        self.setWindowFlags(
            Qt.WindowType.Dialog
            | Qt.WindowType.WindowTitleHint
            | Qt.WindowType.CustomizeWindowHint
        )
        self.setStyleSheet("QDialog { background-color: #FFFBF2; }")

        root = QVBoxLayout(self)
        root.setContentsMargins(24, 22, 24, 20)
        root.setSpacing(12)

        root.addWidget(
            make_brand_lockup(
                icon_size=46,
                title_px=17,
                subtitle="Đang chuẩn bị phòng thi & kết nối Supabase",
            )
        )
        self.status_lbl = QLabel("Đang khởi động môi trường phần mềm Python...")
        self.status_lbl.setWordWrap(True)
        self.status_lbl.setStyleSheet("font-size: 12.5px; color: #5E4F44;")
        root.addWidget(self.status_lbl)

        self.bar = QProgressBar()
        self.bar.setRange(0, 0)
        self.bar.setFixedHeight(10)
        self.bar.setTextVisible(False)
        self.bar.setStyleSheet(
            "QProgressBar { background: #F4E9D8; border: 1.5px solid #E2D5C3; border-radius: 5px; }"
            "QProgressBar::chunk { background: #F05252; border-radius: 4px; }"
        )
        root.addWidget(self.bar)

        self.retry_row = QHBoxLayout()
        self.retry_row.addStretch(1)
        self.close_btn = QPushButton("Thoát")
        self.close_btn.setObjectName("SecondaryButton")
        self.close_btn.clicked.connect(self.reject)
        self.retry_btn = QPushButton("Thử lại")
        self.retry_btn.setObjectName("PrimaryButton")
        self.retry_btn.clicked.connect(self._start_boot)
        self.retry_row.addWidget(self.close_btn)
        self.retry_row.addWidget(self.retry_btn)
        self.close_btn.hide()
        self.retry_btn.hide()
        root.addLayout(self.retry_row)

        self.status_changed.connect(self.status_lbl.setText)
        self.boot_finished.connect(self._on_finished)
        QTimer.singleShot(80, self._start_boot)

    def _start_boot(self) -> None:
        self.close_btn.hide()
        self.retry_btn.hide()
        self.bar.setRange(0, 0)
        self.status_lbl.setText("Đang kiểm tra kết nối máy chủ ExamHub & Supabase...")

        def _bg() -> None:
            ok = self.server_manager.ensure_running(
                progress_cb=lambda m: self.status_changed.emit(m),
                timeout_sec=30.0,
            )
            self.boot_finished.emit(ok)

        threading.Thread(target=_bg, daemon=True).start()

    @pyqtSlot(bool)
    def _on_finished(self, ok: bool) -> None:
        self._ok = ok
        if ok:
            self.accept()
        else:
            self.bar.setRange(0, 1)
            self.bar.setValue(0)
            self.status_lbl.setText(
                "Không thể kết nối hoặc tự khởi động dịch vụ ExamHub tại http://127.0.0.1:3000."
            )
            self.close_btn.show()
            self.retry_btn.show()


def _run_screenshot_verification(win: ExamHubMainWindow, out_dir: Path) -> None:
    """Walk real live UI states in a visible window and export PNG screenshots for visual QA."""
    out_dir.mkdir(parents=True, exist_ok=True)
    report: dict[str, Any] = {"output_dir": str(out_dir), "screenshots": [], "errors": []}
    stage = {"step": "wait_subjects", "ticks": 0}

    timer = QTimer(win)
    timer.setInterval(250)

    def _capture(name: str, widget=None) -> None:
        target = widget or win
        QApplication.processEvents()
        pix = target.grab()
        dest = out_dir / name
        pix.save(str(dest), "PNG")
        report["screenshots"].append(
            {"file": str(dest), "width": pix.width(), "height": pix.height()}
        )

    def _tick() -> None:
        stage["ticks"] += 1
        if stage["ticks"] > 80:
            report["errors"].append(f"Timed out in stage {stage['step']}")
            timer.stop()
            print(json.dumps(report, ensure_ascii=False))
            QApplication.quit()
            return

        cur = stage["step"]
        if cur == "wait_subjects":
            sv = win.subjects_view
            if not sv._loading and len(sv._subjects) >= 1:
                stage["step"] = "transition_to_detail"
                stage["ticks"] = 0

                def _go_detail() -> None:
                    _capture("01_subjects.png")
                    win.open_subject_detail("toan-hoc")
                    stage["step"] = "wait_detail"
                    stage["ticks"] = 0

                QTimer.singleShot(250, _go_detail)

        elif cur == "wait_detail":
            dv = win.subject_detail_view
            if not dv._loading and dv.ledger_layout.count() > 0:
                stage["step"] = "transition_to_lobby"
                stage["ticks"] = 0

                def _go_lobby() -> None:
                    _capture("02_subject_detail.png")
                    try:
                        detail = win.api_client.get_subject_detail("toan-hoc")
                        exams = detail.get("exams") or []
                        if exams:
                            win.open_exam_lobby(str(exams[0]["id"]), "")
                        else:
                            report["errors"].append("No exams found for toan-hoc")
                    except Exception as exc:
                        report["errors"].append(str(exc))
                    stage["step"] = "wait_lobby"
                    stage["ticks"] = 0

                QTimer.singleShot(250, _go_lobby)

        elif cur == "wait_lobby":
            lv = win.exam_lobby_view
            if not lv._loading and lv._exam.get("id"):
                stage["step"] = "capturing_login"
                stage["ticks"] = 0

                def _show_login() -> None:
                    _capture("03_exam_lobby.png")
                    dlg = LoginDialog(win.api_client, parent=win)
                    dlg.show()
                    dlg.raise_()
                    dlg.activateWindow()

                    def _cap_dlg() -> None:
                        _capture("04_login_dialog.png", widget=dlg)
                        dlg.close()
                        win.sidebar.hide()
                        win.stack.setCurrentWidget(win.exam_room_view)
                        win.exam_room_view.load_preview_sample()

                        def _cap_exam() -> None:
                            _capture("05_exam_room_preview.png")
                            timer.stop()
                            print(json.dumps(report, ensure_ascii=False))
                            QApplication.quit()

                        QTimer.singleShot(250, _cap_exam)

                    QTimer.singleShot(250, _cap_dlg)

                QTimer.singleShot(250, _show_login)

    timer.timeout.connect(_tick)
    timer.start()


def run(argv: list[str] | None = None) -> int:
    os.environ.setdefault("PYTHONUTF8", "1")
    logger = setup_logging()

    parser = argparse.ArgumentParser(description="ExamHub Studio Application")
    parser.add_argument(
        "--verify-screenshots",
        type=str,
        default=None,
        help="Capture rendered PNG screenshots to the specified directory and exit cleanly.",
    )
    args, qt_args = parser.parse_known_args(argv)

    if os.name == "nt":
        try:
            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(
                "ExamHub.Studio.Desktop.1"
            )
        except Exception:
            pass

    app = QApplication([sys.argv[0], *qt_args])
    app.setApplicationName("ExamHub Studio")
    app.setApplicationDisplayName("ExamHub Studio")
    app.setOrganizationName("ExamHub")
    app.setWindowIcon(create_brand_icon())
    app.setStyleSheet(APP_STYLESHEET)

    cfg = load_config()
    server_url = str(cfg.get("server_url") or "http://127.0.0.1:3000")
    server_mgr = BackendServerManager(PROJECT_ROOT, server_url=server_url)

    if not server_mgr.is_alive():
        splash = BootSplashDialog(server_mgr)
        if splash.exec() != QDialog.DialogCode.Accepted:
            logger.error("Backend failed to start; exiting ExamHub Desktop.")
            server_mgr.shutdown()
            return 1

    api_client = ExamHubApiClient(base_url=server_url)
    win = ExamHubMainWindow(api_client=api_client, server_manager=server_mgr)
    win.show()

    if args.verify_screenshots:
        _run_screenshot_verification(win, Path(args.verify_screenshots))

    return app.exec()


if __name__ == "__main__":
    raise SystemExit(run())
