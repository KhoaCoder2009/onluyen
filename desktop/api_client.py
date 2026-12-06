from __future__ import annotations

import threading
import time
from typing import Any, Callable
from urllib.parse import quote

import requests
from requests.adapters import HTTPAdapter

from desktop.config import (
    DEFAULT_SERVER_URL,
    clear_session_cookie,
    load_session_cookie,
    save_session_cookie,
)


class ApiError(Exception):
    """Structured API error carrying HTTP status code and Vietnamese user message."""

    def __init__(self, message: str, status_code: int = 0, payload: Any = None) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.payload = payload


class ExamHubApiClient:
    """Thread-safe lock-free HTTP client wired to ExamHub Next.js + Supabase REST endpoints."""

    def __init__(self, base_url: str = DEFAULT_SERVER_URL) -> None:
        self.base_url = base_url.rstrip("/")
        self._lock = threading.RLock()
        self._local = threading.local()
        self._media_cache: dict[str, bytes] = {}
        self._resp_cache: dict[str, tuple[float, Any]] = {}
        self._inflight: dict[str, dict[str, Any]] = {}
        self._cache_ttl = 60.0
        self._auth_token: str | None = load_session_cookie()

    def _get_session(self) -> requests.Session:
        sess = getattr(self._local, "session", None)
        if sess is None:
            sess = requests.Session()
            adapter = HTTPAdapter(pool_connections=8, pool_maxsize=8)
            sess.mount("http://", adapter)
            sess.mount("https://", adapter)
            if "127.0.0.1" in self.base_url or "localhost" in self.base_url:
                sess.trust_env = False
            sess.headers.update({"Accept": "application/json"})
            self._local.session = sess

        with self._lock:
            token = self._auth_token

        if token:
            current = next((c.value for c in sess.cookies if c.name == "examhub_session"), None)
            if current != token or sum(1 for c in sess.cookies if c.name == "examhub_session") > 1:
                sess.cookies.clear()
                sess.cookies.set("examhub_session", token, path="/")
        elif any(c.name == "examhub_session" for c in sess.cookies):
            sess.cookies.clear()
        return sess

    def _cache_get(self, key: str, max_age: float | None = None) -> Any | None:
        ttl = self._cache_ttl if max_age is None else max_age
        with self._lock:
            entry = self._resp_cache.get(key)
            if not entry:
                return None
            ts, payload = entry
            if (time.monotonic() - ts) > ttl:
                self._resp_cache.pop(key, None)
                return None
            return payload

    def cache_is_fresh(self, key: str, max_age: float = 10.0) -> bool:
        with self._lock:
            entry = self._resp_cache.get(key)
            if not entry:
                return False
            ts, _payload = entry
            return (time.monotonic() - ts) <= max_age

    def _cache_set(self, key: str, payload: Any) -> None:
        with self._lock:
            self._resp_cache[key] = (time.monotonic(), payload)

    def invalidate_cache(self) -> None:
        with self._lock:
            self._resp_cache.clear()

    def _dedup_get(self, inflight_key: str, fn: Callable[[], Any]) -> Any:
        with self._lock:
            slot = self._inflight.get(inflight_key)
            if slot is None:
                slot = {"event": threading.Event(), "result": None, "error": None}
                self._inflight[inflight_key] = slot
                leader = True
            else:
                leader = False

        if not leader:
            slot["event"].wait()
            if slot["error"] is not None:
                raise slot["error"]
            return slot["result"]

        try:
            res = fn()
            slot["result"] = res
            return res
        except Exception as exc:
            slot["error"] = exc
            raise
        finally:
            with self._lock:
                if self._inflight.get(inflight_key) is slot:
                    self._inflight.pop(inflight_key, None)
            slot["event"].set()

    def _url(self, path: str) -> str:
        if path.startswith("http://") or path.startswith("https://"):
            return path
        if not path.startswith("/"):
            path = "/" + path
        return f"{self.base_url}{path}"

    def _request(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        json_body: Any = None,
        timeout: float = 15.0,
    ) -> Any:
        url = self._url(path)
        sess = self._get_session()
        try:
            resp = sess.request(
                method=method,
                url=url,
                params=params,
                json=json_body,
                timeout=timeout,
            )
        except requests.RequestException as exc:
            raise ApiError(
                "Không thể kết nối tới máy chủ ExamHub. Kiểm tra dịch vụ nền hoặc kết nối mạng.",
                status_code=0,
                payload=str(exc),
            ) from exc

        new_cookie = resp.cookies.get("examhub_session")
        if new_cookie:
            with self._lock:
                self._auth_token = new_cookie

        try:
            data = resp.json()
        except Exception:
            data = {"error": resp.text.strip() or f"HTTP {resp.status_code}"}

        if not resp.ok:
            msg = (
                data.get("error")
                if isinstance(data, dict)
                else None
            ) or f"Yêu cầu thất bại (HTTP {resp.status_code})."
            raise ApiError(str(msg), status_code=resp.status_code, payload=data)

        return data

    # -------- Settings & Auth --------

    def get_public_settings(self) -> dict[str, Any]:
        return self._request("GET", "/api/settings/public")

    def get_me(self) -> dict[str, Any] | None:
        try:
            data = self._request("GET", "/api/auth/me")
            return data.get("user")
        except ApiError:
            return None

    def login(self, email: str, password: str, remember: bool = True) -> dict[str, Any]:
        data = self._request(
            "POST",
            "/api/auth/login",
            json_body={"email": email.strip(), "password": password},
        )
        with self._lock:
            token = self._auth_token or self._get_session().cookies.get("examhub_session")
            self._auth_token = token
        if remember and token:
            save_session_cookie(token)
        elif not remember:
            clear_session_cookie()
        self.invalidate_cache()
        return data.get("user")

    def logout(self) -> None:
        try:
            self._request("POST", "/api/auth/logout")
        except ApiError:
            pass
        finally:
            with self._lock:
                self._auth_token = None
            sess = getattr(self._local, "session", None)
            if sess is not None:
                sess.cookies.clear()
            self.invalidate_cache()
            clear_session_cookie()

    # -------- Subjects & Exams --------

    def peek_subjects(self, max_age: float = 60.0) -> list[dict[str, Any]] | None:
        return self._cache_get("subjects:all", max_age=max_age)

    def subjects_is_fresh(self, max_age: float = 10.0) -> bool:
        return self.cache_is_fresh("subjects:all", max_age=max_age)

    def peek_subject_summary(self, slug: str) -> dict[str, Any] | None:
        subjects = self.peek_subjects(max_age=3600.0) or []
        for s in subjects:
            if str(s.get("slug", "")) == slug:
                return s
        return None

    def get_subjects(self, *, force_fresh: bool = False) -> list[dict[str, Any]]:
        def _run() -> list[dict[str, Any]]:
            params = {"fresh": "1"} if force_fresh else None
            data = self._request("GET", "/api/subjects", params=params)
            subjects = data.get("subjects") or []
            self._cache_set("subjects:all", subjects)
            return subjects

        return self._dedup_get(f"subjects:{int(force_fresh)}", _run)

    def peek_subject_detail(
        self,
        slug: str,
        *,
        status: str = "ALL",
        grade: str = "",
        exam_type: str = "",
        max_age: float = 60.0,
    ) -> dict[str, Any] | None:
        key = f"subject:{slug}:{status}:{grade}:{exam_type}"
        return self._cache_get(key, max_age=max_age)

    def subject_detail_is_fresh(
        self,
        slug: str,
        *,
        status: str = "ALL",
        grade: str = "",
        exam_type: str = "",
        max_age: float = 10.0,
    ) -> bool:
        key = f"subject:{slug}:{status}:{grade}:{exam_type}"
        return self.cache_is_fresh(key, max_age=max_age)

    def get_subject_detail(
        self,
        slug: str,
        *,
        status: str = "ALL",
        grade: str = "",
        exam_type: str = "",
        force_fresh: bool = False,
    ) -> dict[str, Any]:
        key = f"subject:{slug}:{status}:{grade}:{exam_type}"

        def _run() -> dict[str, Any]:
            params: dict[str, Any] = {}
            if status:
                params["status"] = status
            if grade:
                params["grade"] = grade
            if exam_type:
                params["examType"] = exam_type
            if force_fresh:
                params["fresh"] = "1"
            data = self._request("GET", f"/api/subjects/{quote(slug)}", params=params)
            self._cache_set(key, data)
            return data

        return self._dedup_get(f"{key}:{int(force_fresh)}", _run)

    def verify_access_code(self, code: str) -> dict[str, Any]:
        return self._request("POST", "/api/exams/verify-code", json_body={"code": code.strip()})

    def peek_exam_detail(self, exam_id: str, max_age: float = 60.0) -> dict[str, Any] | None:
        return self._cache_get(f"exam:{exam_id}", max_age=max_age)

    def exam_detail_is_fresh(self, exam_id: str, max_age: float = 10.0) -> bool:
        return self.cache_is_fresh(f"exam:{exam_id}", max_age=max_age)

    def get_exam_detail(self, exam_id: str, *, force_fresh: bool = False) -> dict[str, Any]:
        def _run() -> dict[str, Any]:
            params = {"fresh": "1"} if force_fresh else None
            data = self._request("GET", f"/api/exams/{quote(exam_id)}", params=params)
            self._cache_set(f"exam:{exam_id}", data)
            return data

        return self._dedup_get(f"exam:{exam_id}:{int(force_fresh)}", _run)

    def start_exam(
        self,
        exam_id: str,
        *,
        acknowledged_rules: bool = True,
        access_code: str | None = None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {"acknowledgedRules": acknowledged_rules}
        if access_code:
            payload["accessCode"] = access_code.strip()
        res = self._request("POST", f"/api/exams/{quote(exam_id)}/start", json_body=payload)
        self.invalidate_cache()
        return res

    # -------- Active Exam Session --------

    def get_session(self, session_id: str) -> dict[str, Any]:
        return self._request("GET", f"/api/sessions/{quote(session_id)}")

    def save_answer(
        self,
        session_id: str,
        *,
        question_id: str,
        answer_data: Any,
        is_marked: bool,
        client_seq: int,
    ) -> dict[str, Any]:
        return self._request(
            "PUT",
            f"/api/sessions/{quote(session_id)}/answers",
            json_body={
                "questionId": question_id,
                "answerData": answer_data,
                "isMarked": bool(is_marked),
                "clientSeq": int(client_seq),
            },
        )

    def submit_session(
        self,
        session_id: str,
        *,
        trigger: str = "MANUAL",
        idempotency_key: str | None = None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {"trigger": trigger}
        if idempotency_key:
            payload["idempotencyKey"] = idempotency_key
        res = self._request(
            "POST",
            f"/api/sessions/{quote(session_id)}/submit",
            json_body=payload,
            timeout=25.0,
        )
        self.invalidate_cache()
        return res

    # -------- Results & History --------

    def get_result(self, session_id: str) -> dict[str, Any]:
        return self._request("GET", f"/api/sessions/{quote(session_id)}/result")

    def peek_history(self, max_age: float = 30.0) -> list[dict[str, Any]] | None:
        return self._cache_get("history:all", max_age=max_age)

    def history_is_fresh(self, max_age: float = 10.0) -> bool:
        return self.cache_is_fresh("history:all", max_age=max_age)

    def get_history(self, *, force_fresh: bool = False) -> list[dict[str, Any]]:
        def _run() -> list[dict[str, Any]]:
            params = {"fresh": "1"} if force_fresh else None
            data = self._request("GET", "/api/history", params=params)
            history = data.get("history") or []
            self._cache_set("history:all", history)
            return history

        return self._dedup_get(f"history:{int(force_fresh)}", _run)

    # -------- Media --------

    def fetch_media_bytes(self, url: str, timeout: float = 12.0) -> bytes:
        full_url = self._url(url)
        with self._lock:
            if full_url in self._media_cache:
                return self._media_cache[full_url]
        resp = self._get_session().get(full_url, timeout=timeout)
        if not resp.ok:
            raise ApiError(f"Không tải được tệp minh họa ({resp.status_code}).", resp.status_code)
        raw = resp.content
        with self._lock:
            self._media_cache[full_url] = raw
        return raw

    # -------- Admin --------

    def get_admin_dashboard(self) -> dict[str, Any]:
        return self._request("GET", "/api/admin/dashboard")

    def get_admin_exams(self) -> list[dict[str, Any]]:
        data = self._request("GET", "/api/admin/exams")
        return data.get("exams") or []

    def set_admin_exam_status(self, exam_id: str, status: str) -> dict[str, Any]:
        res = self._request("POST", f"/api/admin/exams/{exam_id}/status", json_body={"status": status})
        self.invalidate_cache()
        return res

    def delete_admin_exam(self, exam_id: str) -> dict[str, Any]:
        res = self._request("DELETE", f"/api/admin/exams/{exam_id}")
        self.invalidate_cache()
        return res

    def get_admin_questions(self, q: str = "") -> list[dict[str, Any]]:
        params = {"q": q} if q else None
        data = self._request("GET", "/api/admin/questions", params=params)
        return data.get("questions") or []

    def get_admin_students(self, q: str = "") -> list[dict[str, Any]]:
        params = {"q": q} if q else None
        data = self._request("GET", "/api/admin/students", params=params)
        return data.get("students") or []

    def create_admin_student(self, payload: dict[str, Any]) -> dict[str, Any]:
        return self._request("POST", "/api/admin/students", json_body=payload)

    def set_admin_student_status(
        self, student_id: str, status: str, class_name: str | None = None
    ) -> dict[str, Any]:
        return self._request(
            "PATCH",
            f"/api/admin/students/{student_id}",
            json_body={"status": status, "className": class_name},
        )

    def get_admin_submissions(self, q: str = "") -> list[dict[str, Any]]:
        params = {"q": q} if q else None
        data = self._request("GET", "/api/admin/submissions", params=params)
        return data.get("submissions") or []
