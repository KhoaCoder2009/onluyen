from __future__ import annotations

import ctypes
import logging
import os
from pathlib import Path
from typing import Any

logger = logging.getLogger("examhub_desktop.rust")

_DLL_PATH = Path(__file__).resolve().parent / "native" / "examhub_core.dll"
RUST_ENABLED = False
RUST_VERSION = "disabled"
_LIB: ctypes.CDLL | None = None


def _load_rust_library() -> None:
    global RUST_ENABLED, RUST_VERSION, _LIB
    if os.environ.get("EXAMHUB_DISABLE_RUST") == "1":
        return
    if not _DLL_PATH.exists():
        logger.warning("Rust core DLL not found at %s; using Python fallback.", _DLL_PATH)
        return
    try:
        lib = ctypes.CDLL(str(_DLL_PATH))

        lib.eh_version.argtypes = []
        lib.eh_version.restype = ctypes.c_char_p

        lib.eh_free_string.argtypes = [ctypes.c_void_p]
        lib.eh_free_string.restype = None

        lib.eh_format_rich_html.argtypes = [ctypes.c_char_p, ctypes.c_char_p, ctypes.c_char_p]
        lib.eh_format_rich_html.restype = ctypes.c_void_p

        lib.eh_format_plain_math.argtypes = [ctypes.c_char_p]
        lib.eh_format_plain_math.restype = ctypes.c_void_p

        lib.eh_format_unicode_math.argtypes = [ctypes.c_char_p]
        lib.eh_format_unicode_math.restype = ctypes.c_void_p

        lib.eh_match_vi.argtypes = [ctypes.c_char_p, ctypes.c_char_p]
        lib.eh_match_vi.restype = ctypes.c_int

        ver_bytes = lib.eh_version()
        RUST_VERSION = ver_bytes.decode("utf-8", errors="replace") if ver_bytes else "examhub_core"
        _LIB = lib
        RUST_ENABLED = True
        logger.info("Loaded native engine: %s from %s", RUST_VERSION, _DLL_PATH)
    except Exception as exc:
        logger.warning("Failed loading Rust core DLL %s: %s", _DLL_PATH, exc)


_load_rust_library()


def _take_owned_cstr(ptr: int | None) -> str:
    if not ptr or _LIB is None:
        return ""
    try:
        raw = ctypes.string_at(ptr)
        return raw.decode("utf-8", errors="replace")
    finally:
        _LIB.eh_free_string(ptr)


def rust_format_unicode_math(text: str) -> str:
    if not RUST_ENABLED or _LIB is None:
        raise RuntimeError("Rust core is not enabled")
    if not text:
        return ""
    ptr = _LIB.eh_format_unicode_math(text.encode("utf-8"))
    return _take_owned_cstr(ptr)


def rust_format_plain_math(text: str) -> str:
    if not RUST_ENABLED or _LIB is None:
        raise RuntimeError("Rust core is not enabled")
    if not text:
        return ""
    ptr = _LIB.eh_format_plain_math(text.encode("utf-8"))
    return _take_owned_cstr(ptr)


def rust_format_rich_html(content: str, code_snippet: dict[str, Any] | None = None) -> str:
    if not RUST_ENABLED or _LIB is None:
        raise RuntimeError("Rust core is not enabled")
    content_b = (content or "").encode("utf-8")
    lang_b: bytes | None = None
    code_b: bytes | None = None
    if code_snippet and isinstance(code_snippet, dict) and code_snippet.get("code"):
        lang_b = str(code_snippet.get("language") or "code").encode("utf-8")
        code_b = str(code_snippet.get("code")).encode("utf-8")
    ptr = _LIB.eh_format_rich_html(content_b, lang_b, code_b)
    return _take_owned_cstr(ptr)


def rust_match_vi(haystack: str, needle: str) -> bool:
    if not RUST_ENABLED or _LIB is None:
        raise RuntimeError("Rust core is not enabled")
    if not needle or not needle.strip():
        return True
    res = _LIB.eh_match_vi(
        (haystack or "").encode("utf-8"),
        needle.encode("utf-8"),
    )
    return bool(res)
