from __future__ import annotations

import json
from typing import Any

from PyQt6.QtCore import Qt, pyqtSignal
from PyQt6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QLabel,
    QPushButton,
    QScrollArea,
    QVBoxLayout,
    QWidget,
)

from desktop.api_client import ApiError, ExamHubApiClient
from desktop.config import QUESTION_TYPE_LABELS, format_datetime_vi
from desktop.math_format import format_plain_math, format_rich_html, format_unicode_math
from desktop.theme import mascot_cheer_pixmap
from desktop.widgets.svg_badge import AutoHeightRichText, PillLabel, h_divider
from desktop.workers import run_async

_OUTCOME_META: dict[str, tuple[str, str]] = {
    "CORRECT": ("Đúng", "emerald"),
    "INCORRECT": ("Sai", "danger"),
    "PARTIAL": ("Đúng một phần", "warning"),
    "UNANSWERED": ("Chưa trả lời", "neutral"),
    "PENDING_MANUAL": ("Chờ chấm tự luận", "sky"),
}


def _format_answer_summary(qtype: str, ans: Any, options: Any = None) -> str:
    if ans is None:
        return "Không có câu trả lời"
    if isinstance(ans, str):
        return format_unicode_math(ans)
    if isinstance(ans, list):
        return ", ".join(format_unicode_math(str(x)) for x in ans) or "Trống"
    if not isinstance(ans, dict):
        return str(ans)

    if qtype == "SINGLE_CHOICE" and ("selectedOptionId" in ans or "optionId" in ans):
        return str(ans.get("selectedOptionId") or ans.get("optionId") or "Chưa chọn")
    if qtype == "MULTIPLE_CHOICE" and "selectedOptionIds" in ans:
        vals = ans.get("selectedOptionIds") or []
        return ", ".join(str(x) for x in vals) if vals else "Chưa chọn"
    if qtype == "TRUE_FALSE":
        sts = ans.get("statements") if "statements" in ans else ans
        if isinstance(sts, dict):
            return ", ".join(
                f"{k}: {'Đúng' if v is True else ('Sai' if v is False else '—')}"
                for k, v in sts.items()
            )
    if qtype in ("SHORT_ANSWER", "ESSAY"):
        if "text" in ans:
            return format_unicode_math(str(ans["text"] or ""))
        acc = ans.get("accepted") or ans.get("acceptedAnswers")
        if isinstance(acc, list):
            return ", ".join(format_unicode_math(str(x)) for x in acc)
    if qtype == "FILL_IN_BLANK":
        blanks = ans.get("blanks") if "blanks" in ans else ans
        if isinstance(blanks, dict):
            parts = []
            for k, v in blanks.items():
                val_str = ", ".join(str(x) for x in v) if isinstance(v, list) else str(v)
                parts.append(f"[{k}] = {format_unicode_math(val_str)}")
            return "; ".join(parts)
    if qtype == "MATCHING":
        pairs = ans.get("pairs") if "pairs" in ans else ans
        if isinstance(pairs, dict):
            return ", ".join(f"{k} → {v}" for k, v in pairs.items())
    return json.dumps(ans, ensure_ascii=False)


class ResultView(QWidget):
    """Displays exam scores, score gating notices, and detailed question review."""

    back_to_history = pyqtSignal()
    back_to_subjects = pyqtSignal()

    def __init__(self, api_client: ExamHubApiClient, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.api_client = api_client
        self._session_id = ""
        self._loading = False
        self._last_data: dict[str, Any] | None = None
        self._filter_mode = "ALL"  # ALL | WRONG | CORRECT

        outer = QVBoxLayout(self)
        outer.setContentsMargins(0, 0, 0, 0)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)
        outer.addWidget(scroll)

        page = QWidget()
        page.setObjectName("WhitePage")
        scroll.setWidget(page)

        self.root = QVBoxLayout(page)
        self.root.setContentsMargins(32, 24, 32, 32)
        self.root.setSpacing(16)

        nav_row = QHBoxLayout()
        nav_row.setSpacing(16)
        hist_btn = QPushButton("← Lịch sử làm bài")
        hist_btn.setObjectName("LinkButton")
        hist_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        hist_btn.clicked.connect(self.back_to_history.emit)
        nav_row.addWidget(hist_btn)

        subj_btn = QPushButton("← Danh mục môn thi")
        subj_btn.setObjectName("LinkButton")
        subj_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        subj_btn.clicked.connect(self.back_to_subjects.emit)
        nav_row.addWidget(subj_btn)
        nav_row.addStretch(1)
        self.root.addLayout(nav_row)

        self.content_host = QWidget()
        self.content_layout = QVBoxLayout(self.content_host)
        self.content_layout.setContentsMargins(0, 0, 0, 0)
        self.content_layout.setSpacing(16)
        self.root.addWidget(self.content_host)
        self.root.addStretch(1)

    def load_result(self, session_id: str) -> None:
        if self._loading:
            return
        self._session_id = session_id
        self._loading = True
        self._clear_layout(self.content_layout)
        lbl = QLabel("Đang tải kết quả bài làm...")
        lbl.setObjectName("MutedText")
        self.content_layout.addWidget(lbl)

        def _work():
            return self.api_client.get_result(session_id)

        def _on_ok(data: dict[str, Any]) -> None:
            self._loading = False
            self._last_data = data
            self._filter_mode = "ALL"
            self._render(data)

        def _on_err(exc: Exception) -> None:
            self._loading = False
            self._clear_layout(self.content_layout)
            err = QFrame()
            err.setObjectName("ErrorBanner")
            el = QVBoxLayout(err)
            el.setContentsMargins(16, 14, 16, 14)
            msg = exc.message if isinstance(exc, ApiError) else str(exc)
            t = QLabel(msg)
            t.setStyleSheet("color:#B91C1C;font-size:13.5px;font-weight:600;")
            el.addWidget(t)
            self.content_layout.addWidget(err)

        run_async(_work, on_success=_on_ok, on_error=_on_err, parent_guard=self)

    def _clear_layout(self, layout) -> None:
        while layout.count():
            item = layout.takeAt(0)
            w = item.widget()
            if w is not None:
                w.deleteLater()
            elif item.layout() is not None:
                self._clear_layout(item.layout())

    def _set_filter(self, mode: str) -> None:
        self._filter_mode = mode
        if self._last_data is not None:
            self._render(self._last_data)

    def _render(self, data: dict[str, Any]) -> None:
        self._clear_layout(self.content_layout)
        meta = data.get("meta") or {}
        access = data.get("access") or {}
        score = data.get("score")
        items = data.get("reviewItems") or []

        # Hero Summary Card
        hero = QFrame()
        hero.setObjectName("HairlineCard")
        hl = QVBoxLayout(hero)
        hl.setContentsMargins(24, 22, 24, 22)
        hl.setSpacing(12)

        top_row = QHBoxLayout()
        top_row.setSpacing(16)
        meta_col = QVBoxLayout()
        meta_col.setSpacing(4)
        meta_col.addWidget(PillLabel(str(meta.get("subjectName", "")), "brand"))
        title = QLabel(str(meta.get("examTitle", "Kết quả bài thi")))
        title.setObjectName("PageTitle")
        title.setWordWrap(True)
        meta_col.addWidget(title)
        dur_s = int(meta.get("durationSeconds", 0))
        d_m, d_sec = divmod(dur_s, 60)
        info = QLabel(
            f"Thí sinh: {meta.get('studentName', '')}  ·  "
            f"Nộp lúc: {format_datetime_vi(meta.get('submittedAt'))}  ·  "
            f"Thời gian làm: {d_m} phút {d_sec:02d} giây"
        )
        info.setObjectName("SubtleMeta")
        meta_col.addWidget(info)
        top_row.addLayout(meta_col, 1)

        if access.get("canViewScore") and score:
            cheer_lbl = QLabel()
            cheer_lbl.setFixedSize(84, 84)
            cheer_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
            cheer_lbl.setPixmap(mascot_cheer_pixmap(84))
            top_row.addWidget(cheer_lbl)

            score_box = QFrame()
            score_box.setObjectName("SubtlePanel")
            sb = QVBoxLayout(score_box)
            sb.setContentsMargins(20, 12, 20, 12)
            sb.setSpacing(2)
            s_lbl = QLabel("Tổng điểm đạt được")
            s_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
            s_lbl.setStyleSheet("font-size:11px;font-weight:700;color:#6E7085;")
            val = QLabel(f"{score.get('totalScore', 0)} / {score.get('maxScore', 0)}")
            val.setAlignment(Qt.AlignmentFlag.AlignCenter)
            val.setStyleSheet(
                "font-family:Consolas,monospace;font-size:26px;font-weight:800;color:#8175D8;"
            )
            sb.addWidget(s_lbl)
            sb.addWidget(val)
            top_row.addWidget(score_box)

        hl.addLayout(top_row)

        if access.get("canViewScore") and score:
            hl.addWidget(h_divider())
            pills = QHBoxLayout()
            pills.setSpacing(8)
            pills.addWidget(PillLabel(f"Đúng: {score.get('correctCount', 0)}", "emerald"))
            pills.addWidget(PillLabel(f"Sai: {score.get('incorrectCount', 0)}", "danger"))
            if int(score.get("partialCount", 0)) > 0:
                pills.addWidget(PillLabel(f"Một phần: {score['partialCount']}", "warning"))
            pills.addWidget(PillLabel(f"Chưa làm: {score.get('unansweredCount', 0)}", "neutral"))
            if int(score.get("essayCount", 0)) > 0:
                pills.addWidget(PillLabel(f"Tự luận: {score['essayCount']}", "sky"))
            pills.addStretch(1)
            hl.addLayout(pills)
        elif access.get("blockedReason"):
            notice = QFrame()
            notice.setObjectName("WarningBanner")
            nl = QHBoxLayout(notice)
            nl.setContentsMargins(14, 10, 14, 10)
            msg_l = QLabel(str(access["blockedReason"]))
            msg_l.setWordWrap(True)
            msg_l.setStyleSheet("color:#83580D;font-size:13px;font-weight:600;")
            nl.addWidget(msg_l)
            hl.addWidget(notice)

        self.content_layout.addWidget(hero)

        # Detailed review with wrong-answer filter
        if items:
            wrong_items = [
                it for it in items if str(it.get("outcome") or "UNANSWERED") in ("INCORRECT", "PARTIAL", "UNANSWERED")
            ]
            correct_items = [
                it for it in items if str(it.get("outcome") or "") == "CORRECT"
            ]
            if self._filter_mode == "WRONG":
                visible_items = wrong_items
            elif self._filter_mode == "CORRECT":
                visible_items = correct_items
            else:
                visible_items = items

            sec_row = QHBoxLayout()
            sec_row.setSpacing(10)
            sec_title = QLabel(f"Chi tiết từng câu ({len(visible_items)} / {len(items)} câu)")
            sec_title.setObjectName("SectionTitle")
            sec_row.addWidget(sec_title)
            sec_row.addStretch(1)

            for key, text in [
                ("ALL", f"Tất cả ({len(items)})"),
                ("WRONG", f"Câu sai & thiếu ({len(wrong_items)})"),
                ("CORRECT", f"Câu đúng ({len(correct_items)})"),
            ]:
                btn = QPushButton(text)
                btn.setCursor(Qt.CursorShape.PointingHandCursor)
                active = self._filter_mode == key
                if active:
                    btn.setStyleSheet(
                        "background:#8175D8;color:#FFFFFF;border:1px solid #6C5FC7;border-radius:12px;padding:6px 12px;font-size:12px;font-weight:700;"
                    )
                else:
                    btn.setStyleSheet(
                        "background:#FFFFFF;color:#55576A;border:1px solid #ECE8F2;border-radius:12px;padding:6px 12px;font-size:12px;font-weight:600;"
                    )
                btn.clicked.connect(lambda _c=False, m=key: self._set_filter(m))
                sec_row.addWidget(btn)

            self.content_layout.addLayout(sec_row)

            if not visible_items:
                empty_box = QFrame()
                empty_box.setObjectName("HairlineCard")
                eb = QVBoxLayout(empty_box)
                eb.setContentsMargins(24, 20, 24, 20)
                el = QLabel("Tuyệt vời! Không có câu nào thuộc bộ lọc này.")
                el.setStyleSheet("font-size:13.5px;font-weight:600;color:#1F6E4C;")
                eb.addWidget(el)
                self.content_layout.addWidget(empty_box)

            for item in visible_items:
                idx = item.get("orderIndex") or (items.index(item) + 1)
                qtype = str(item.get("questionType", ""))
                outcome = str(item.get("outcome") or "UNANSWERED")
                o_label, o_tone = _OUTCOME_META.get(outcome, ("Đã ghi nhận", "neutral"))

                card = QFrame()
                card.setObjectName("HairlineCard")
                cl = QVBoxLayout(card)
                cl.setContentsMargins(20, 16, 20, 16)
                cl.setSpacing(10)

                head = QHBoxLayout()
                head.setSpacing(8)
                q_lbl = QLabel(f"Câu {idx}")
                q_lbl.setStyleSheet("font-size:14px;font-weight:700;color:#0F172A;")
                head.addWidget(q_lbl)
                head.addWidget(PillLabel(QUESTION_TYPE_LABELS.get(qtype, qtype), "neutral"))
                head.addWidget(PillLabel(o_label, o_tone))
                head.addStretch(1)
                if item.get("earnedScore") is not None:
                    pts_lbl = QLabel(f"{item['earnedScore']} / {item.get('maxScore', 0)} điểm")
                    pts_lbl.setStyleSheet(
                        "font-family:Consolas,monospace;font-size:12.5px;font-weight:700;color:#334155;"
                    )
                    head.addWidget(pts_lbl)
                cl.addLayout(head)

                stem = AutoHeightRichText(
                    format_rich_html(str(item.get("content", "")), item.get("codeSnippet"))
                )
                cl.addWidget(stem)

                stu_txt = _format_answer_summary(qtype, item.get("studentAnswer"), item.get("options"))
                ans_panel = QFrame()
                ans_panel.setObjectName("SubtlePanel")
                ap = QVBoxLayout(ans_panel)
                ap.setContentsMargins(12, 10, 12, 10)
                ap.setSpacing(4)
                stu_l = QLabel(f"Bài làm của bạn: {stu_txt}")
                stu_l.setWordWrap(True)
                stu_l.setStyleSheet("font-size:12.5px;color:#0F172A;font-weight:600;")
                ap.addWidget(stu_l)

                if "correctAnswer" in item:
                    cor_txt = _format_answer_summary(qtype, item.get("correctAnswer"), item.get("options"))
                    cor_l = QLabel(f"Đáp án đúng: {cor_txt}")
                    cor_l.setWordWrap(True)
                    cor_l.setStyleSheet("font-size:12.5px;color:#1F6E4C;font-weight:700;")
                    ap.addWidget(cor_l)

                if item.get("manualFeedback"):
                    fb_l = QLabel(f"Nhận xét giáo viên: {item['manualFeedback']}")
                    fb_l.setWordWrap(True)
                    fb_l.setStyleSheet("font-size:12.5px;color:#0369A1;")
                    ap.addWidget(fb_l)

                cl.addWidget(ans_panel)

                if item.get("explanation"):
                    exp_box = QFrame()
                    is_wrong = outcome in ("INCORRECT", "PARTIAL", "UNANSWERED")
                    exp_box.setStyleSheet(
                        "background:#F5F2FF;border:1px solid #DDD4FB;border-radius:10px;"
                        if is_wrong
                        else "background:#FFFFFF;border:1px solid #ECE8F2;border-radius:10px;"
                    )
                    el = QVBoxLayout(exp_box)
                    el.setContentsMargins(14, 10, 14, 10)
                    el.addWidget(
                        AutoHeightRichText(
                            "<div style='font-family:Segoe UI,sans-serif;font-size:12.5px;color:#303247;'>"
                            f"<b>Giải thích chi tiết:</b> {format_plain_math(str(item['explanation']))}</div>"
                        )
                    )
                    cl.addWidget(exp_box)

                self.content_layout.addWidget(card)
