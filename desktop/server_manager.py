from __future__ import annotations

import logging
import os
import shutil
import socket
import subprocess
import time
from pathlib import Path
from typing import Callable
from urllib.parse import urlparse

import requests

logger = logging.getLogger("examhub_desktop.server")

CREATE_NO_WINDOW = 0x08000000


class BackendServerManager:
    """Connects to an active ExamHub backend or launches `next start` silently when offline."""

    def __init__(self, project_root: Path, server_url: str = "http://127.0.0.1:3000") -> None:
        self.project_root = Path(project_root)
        self.server_url = server_url.rstrip("/")
        self._spawned_proc: subprocess.Popen[bytes] | None = None
        parsed = urlparse(self.server_url)
        self.port = parsed.port or (443 if parsed.scheme == "https" else 80)
        self.host = parsed.hostname or "127.0.0.1"

    def _port_open(self, timeout: float = 0.4) -> bool:
        try:
            with socket.create_connection((self.host, self.port), timeout=timeout):
                return True
        except Exception:
            return False

    def is_alive(self, timeout: float = 4.5) -> bool:
        if not self._port_open(timeout=0.5):
            return False
        try:
            resp = requests.get(
                f"{self.server_url}/api/settings/public",
                timeout=timeout,
                proxies={"http": None, "https": None}
                if self.host in ("127.0.0.1", "localhost")
                else None,
            )
            return resp.status_code == 200
        except Exception:
            return False

    def has_production_build(self) -> bool:
        return (self.project_root / ".next" / "BUILD_ID").exists()

    def _find_npx(self) -> str | None:
        for candidate in ("npx.cmd", "npx"):
            found = shutil.which(candidate)
            if found:
                return found
        fallback = Path(r"C:\Program Files\nodejs\npx.cmd")
        if fallback.exists():
            return str(fallback)
        return None

    def ensure_running(
        self,
        progress_cb: Callable[[str], None] | None = None,
        timeout_sec: float = 30.0,
    ) -> bool:
        if self.is_alive():
            logger.info("Detected existing ExamHub backend at %s", self.server_url)
            return True

        if self.host not in ("127.0.0.1", "localhost"):
            logger.warning("Remote server %s unreachable; cannot auto-start", self.server_url)
            return False

        if not self.has_production_build():
            logger.error("Missing .next/BUILD_ID in %s", self.project_root)
            if progress_cb:
                progress_cb("Thiếu bản build (.next) trong thư mục dự án ExamHub.")
            return False

        npx_path = self._find_npx()
        if not npx_path:
            logger.error("npx executable not found in PATH")
            if progress_cb:
                progress_cb("Không tìm thấy Node.js / npx để khởi chạy dịch vụ dữ liệu.")
            return False

        if progress_cb:
            progress_cb("Đang khởi động dịch vụ ExamHub & kết nối Supabase...")

        cmd = [npx_path, "next", "start", "-p", str(self.port), "-H", self.host]
        kwargs: dict = {
            "cwd": str(self.project_root),
            "stdout": subprocess.DEVNULL,
            "stderr": subprocess.DEVNULL,
            "stdin": subprocess.DEVNULL,
        }
        if os.name == "nt":
            kwargs["creationflags"] = CREATE_NO_WINDOW

        try:
            self._spawned_proc = subprocess.Popen(cmd, **kwargs)
            logger.info("Spawned local ExamHub backend PID=%s", self._spawned_proc.pid)
        except Exception as exc:
            logger.exception("Failed spawning backend: %s", exc)
            return False

        deadline = time.monotonic() + timeout_sec
        while time.monotonic() < deadline:
            if self._spawned_proc.poll() is not None:
                logger.error("Spawned backend exited early with code %s", self._spawned_proc.returncode)
                return False
            if self.is_alive(timeout=3.5):
                logger.info("Local ExamHub backend ready at %s", self.server_url)
                return True
            time.sleep(0.45)

        logger.error("Timed out waiting for local ExamHub backend at %s", self.server_url)
        return False

    def shutdown(self) -> None:
        proc = self._spawned_proc
        self._spawned_proc = None
        if proc is None:
            return
        try:
            if proc.poll() is not None:
                return
            logger.info("Stopping desktop-owned ExamHub backend PID=%s", proc.pid)
            if os.name == "nt":
                subprocess.run(
                    ["taskkill", "/PID", str(proc.pid), "/T", "/F"],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    stdin=subprocess.DEVNULL,
                    creationflags=CREATE_NO_WINDOW,
                    timeout=5,
                )
            else:
                proc.terminate()
        except Exception as exc:
            logger.warning("Failed stopping backend process: %s", exc)
