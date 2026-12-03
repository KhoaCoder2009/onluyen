from __future__ import annotations

import json
import logging
from datetime import datetime
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
APP_DATA_DIR = Path.home() / ".examhub_desktop"
CONFIG_PATH = APP_DATA_DIR / "config.json"
SESSION_PATH = APP_DATA_DIR / "session.json"
LOG_PATH = APP_DATA_DIR / "app.log"
DEFAULT_SERVER_URL = "http://127.0.0.1:3000"

EXAM_STATUS_LABELS: dict[str, str] = {
    "DRAFT": "Bản nháp",
    "SCHEDULED": "Sắp diễn ra",
    "OPEN": "Đang mở",
    "ENDED": "Đã kết thúc",
    "CLOSED": "Đã đóng",
    "CANCELLED": "Đã hủy",
}

QUESTION_TYPE_LABELS: dict[str, str] = {
    "SINGLE_CHOICE": "Trắc nghiệm 1 đáp án",
    "MULTIPLE_CHOICE": "Trắc nghiệm nhiều đáp án",
    "TRUE_FALSE": "Đúng / Sai nhiều ý",
    "SHORT_ANSWER": "Trả lời ngắn",
    "FILL_IN_BLANK": "Điền khuyết",
    "MATCHING": "Ghép đôi",
    "ESSAY": "Tự luận",
}

DIFFICULTY_LABELS: dict[str, str] = {
    "RECOGNITION": "Nhận biết",
    "COMPREHENSION": "Thông hiểu",
    "APPLICATION": "Vận dụng",
    "HIGH_APPLICATION": "Vận dụng cao",
}

RESULT_POLICY_LABELS: dict[str, str] = {
    "IMMEDIATE": "Xem điểm ngay sau khi nộp",
    "AFTER_EXAM_END": "Công bố sau khi hết giờ thi",
    "AFTER_MANUAL_GRADING": "Công bố sau khi chấm tự luận",
    "HIDDEN": "Không công khai điểm trực tuyến",
}

ANSWER_REVIEW_POLICY_LABELS: dict[str, str] = {
    "NONE": "Không xem lại chi tiết bài làm",
    "SELECTED_ONLY": "Xem câu hỏi & phương án đã chọn",
    "WITH_CORRECT_ANSWER": "Xem kèm đáp án đúng",
    "WITH_EXPLANATION": "Xem đầy đủ đáp án & lời giải",
}

SUBJECT_GROUPS: list[tuple[str, str]] = [
    ("ALL", "Tất cả"),
    ("STEM", "Khoa học Tự nhiên"),
    ("SOCIAL", "Xã hội & Ngôn ngữ"),
]

_SOCIAL_SLUGS = {"lich-su", "ngu-van", "dia-li", "tieng-anh", "gdcd"}


def get_subject_group(slug: str) -> tuple[str, str]:
    """Return (group_key, Vietnamese group label) matching src/lib/subjects-meta.ts."""
    if slug in _SOCIAL_SLUGS:
        return ("SOCIAL", "Xã hội & Ngôn ngữ")
    return ("STEM", "Khoa học Tự nhiên")


def ensure_app_data_dir() -> Path:
    APP_DATA_DIR.mkdir(parents=True, exist_ok=True)
    return APP_DATA_DIR


def setup_logging() -> logging.Logger:
    """Configure UTF-8 rotating file logging safe under pythonw.exe (no console)."""
    ensure_app_data_dir()
    logger = logging.getLogger("examhub_desktop")
    if logger.handlers:
        return logger
    logger.setLevel(logging.INFO)
    handler = RotatingFileHandler(
        LOG_PATH,
        maxBytes=1_000_000,
        backupCount=2,
        encoding="utf-8",
    )
    formatter = logging.Formatter(
        "%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )
    handler.setFormatter(formatter)
    logger.addHandler(handler)
    logger.propagate = False
    return logger


def load_config() -> dict[str, Any]:
    ensure_app_data_dir()
    defaults: dict[str, Any] = {
        "server_url": DEFAULT_SERVER_URL,
        "remember_session": True,
    }
    if not CONFIG_PATH.exists():
        return defaults
    try:
        raw = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        if isinstance(raw, dict):
            defaults.update(raw)
    except Exception:
        pass
    return defaults


def save_config(cfg: dict[str, Any]) -> None:
    ensure_app_data_dir()
    CONFIG_PATH.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")


def load_session_cookie() -> str | None:
    if not SESSION_PATH.exists():
        return None
    try:
        data = json.loads(SESSION_PATH.read_text(encoding="utf-8"))
        token = data.get("examhub_session")
        return str(token) if token else None
    except Exception:
        return None


def save_session_cookie(token: str) -> None:
    ensure_app_data_dir()
    payload = {
        "examhub_session": token,
        "saved_at": datetime.now().isoformat(timespec="seconds"),
    }
    SESSION_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def clear_session_cookie() -> None:
    try:
        if SESSION_PATH.exists():
            SESSION_PATH.unlink()
    except Exception:
        pass


def format_datetime_vi(iso_str: str | None) -> str:
    """Format ISO timestamp in local time as HH:MM dd/MM/yyyy or 'Không giới hạn'."""
    if not iso_str:
        return "Không giới hạn"
    try:
        cleaned = str(iso_str).strip()
        if cleaned.endswith("Z"):
            cleaned = cleaned[:-1] + "+00:00"
        dt = datetime.fromisoformat(cleaned)
        if dt.tzinfo is not None:
            dt = dt.astimezone()
        return dt.strftime("%H:%M %d/%m/%Y")
    except Exception:
        return str(iso_str)
