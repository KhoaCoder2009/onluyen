from __future__ import annotations

from PyQt6.QtCore import QByteArray, QSize, Qt
from PyQt6.QtGui import QPainter, QPixmap
from PyQt6.QtSvg import QSvgRenderer
from PyQt6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QLabel,
    QSizePolicy,
    QTextBrowser,
    QVBoxLayout,
    QWidget,
)

from desktop.theme import BRAND_ICON_SVG, get_subject_palette, render_svg_pixmap, subject_icon_pixmap


_PILL_STYLES: dict[str, tuple[str, str, str]] = {
    "neutral": ("#F4ECE0", "#DFD2BE", "#4A3E35"),
    "emerald": ("#DCFCE7", "#86EFAC", "#047857"),
    "sky": ("#E0F2FE", "#93C5FD", "#0369A1"),
    "warning": ("#FEF3C7", "#FCD34D", "#B45309"),
    "danger": ("#FFE4E6", "#FDA4AF", "#BE123C"),
    "brand": ("#FFE8E0", "#FDBA74", "#C2410C"),
}


class PillLabel(QLabel):
    """Compact cartoon sticker badge with cheerful pastel borders."""

    def __init__(self, text: str = "", tone: str = "neutral", parent: QWidget | None = None) -> None:
        super().__init__(text, parent)
        self.setSizePolicy(QSizePolicy.Policy.Maximum, QSizePolicy.Policy.Fixed)
        self.set_tone(tone)

    def set_tone(self, tone: str) -> None:
        bg, border, fg = _PILL_STYLES.get(tone, _PILL_STYLES["neutral"])
        self.setStyleSheet(
            f"background-color: {bg}; border: 1.5px solid {border}; color: {fg}; "
            "border-radius: 11px; padding: 3px 10px; font-size: 11px; font-weight: 700;"
        )


def make_subject_icon_box(icon_key: str, *, box_size: int = 44, icon_size: int = 24) -> QFrame:
    pal = get_subject_palette(icon_key)
    box = QFrame()
    box.setFixedSize(box_size, box_size)
    box.setStyleSheet(
        f"background-color: {pal['bg']}; border: 2px solid {pal['border']}; "
        f"border-bottom: 3px solid {pal['bottom']}; border-radius: 13px;"
    )
    layout = QVBoxLayout(box)
    layout.setContentsMargins(0, 0, 0, 0)
    lbl = QLabel()
    lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
    lbl.setPixmap(subject_icon_pixmap(icon_key, size=icon_size))
    layout.addWidget(lbl)
    return box


class AutoHeightRichText(QTextBrowser):
    """QTextBrowser that expands vertically to fit HTML content without inner scrollbars."""

    def __init__(self, html_content: str = "", parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.setReadOnly(True)
        self.setOpenExternalLinks(False)
        self.setOpenLinks(False)
        self.setFrameShape(QFrame.Shape.NoFrame)
        self.setVerticalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Fixed)
        self.setStyleSheet("background: transparent; border: none; padding: 0px;")
        self.document().setDocumentMargin(0)
        if html_content:
            self.set_rich_html(html_content)

    def set_rich_html(self, html_content: str) -> None:
        self.setHtml(html_content)
        self._sync_height()

    def resizeEvent(self, event) -> None:  # type: ignore[override]
        super().resizeEvent(event)
        self._sync_height()

    def _sync_height(self) -> None:
        w = self.viewport().width()
        if w > 20:
            self.document().setTextWidth(float(w))
        h = int(self.document().size().height()) + 4
        self.setFixedHeight(max(22, h))

    def sizeHint(self) -> QSize:  # type: ignore[override]
        return QSize(super().sizeHint().width(), self.minimumHeight() or 32)


def create_media_attachment_widget(
    raw_bytes: bytes,
    url: str,
    caption: str = "",
    max_width: int = 500,
) -> QWidget:
    """Render SVG or raster image bytes into a crisp bordered attachment card."""
    card = QFrame()
    card.setObjectName("SubtlePanel")
    layout = QVBoxLayout(card)
    layout.setContentsMargins(10, 10, 10, 10)
    layout.setSpacing(6)

    img_label = QLabel()
    img_label.setAlignment(Qt.AlignmentFlag.AlignCenter)

    is_svg = url.lower().split("?")[0].endswith(".svg") or b"<svg" in raw_bytes[:256].lower()
    pix = QPixmap()
    if is_svg:
        renderer = QSvgRenderer(QByteArray(raw_bytes))
        if renderer.isValid():
            default_sz = renderer.defaultSize()
            w = default_sz.width() if default_sz.width() > 0 else 440
            h = default_sz.height() if default_sz.height() > 0 else 280
            if w > max_width:
                ratio = max_width / float(w)
                w = max_width
                h = max(120, int(h * ratio))
            pix = QPixmap(w * 2, h * 2)
            pix.fill(Qt.GlobalColor.white)
            painter = QPainter(pix)
            painter.setRenderHint(QPainter.RenderHint.Antialiasing)
            renderer.render(painter)
            painter.end()
            pix.setDevicePixelRatio(2.0)
    else:
        if pix.loadFromData(raw_bytes):
            if pix.width() > max_width:
                pix = pix.scaledToWidth(max_width, Qt.TransformationMode.SmoothTransformation)

    if not pix.isNull():
        img_label.setPixmap(pix)
    else:
        img_label.setText(f"[Tệp minh họa: {url}]")
        img_label.setStyleSheet("color: #64748B; font-size: 12px;")

    layout.addWidget(img_label)

    if caption:
        cap_lbl = QLabel(caption)
        cap_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
        cap_lbl.setWordWrap(True)
        cap_lbl.setStyleSheet("color: #64748B; font-size: 12px;")
        layout.addWidget(cap_lbl)

    return card


def h_divider() -> QFrame:
    line = QFrame()
    line.setObjectName("DividerH")
    return line


def wrap_in_scroll(widget: QWidget) -> QWidget:
    from PyQt6.QtWidgets import QScrollArea

    scroll = QScrollArea()
    scroll.setWidgetResizable(True)
    scroll.setFrameShape(QFrame.Shape.NoFrame)
    scroll.setWidget(widget)
    return scroll


def status_pill_tone(effective_status: str) -> str:
    if effective_status == "OPEN":
        return "emerald"
    if effective_status == "SCHEDULED":
        return "sky"
    return "neutral"


def make_brand_lockup(
    *,
    icon_size: int = 42,
    title_px: int = 16,
    subtitle: str = "Không gian luyện thi",
) -> QWidget:
    """Two-tone cartoon brand lockup combining the owl app emblem, ExamHub wordmark, and STUDIO badge."""
    wrap = QWidget()
    wrap.setStyleSheet("background: transparent;")
    row = QHBoxLayout(wrap)
    row.setContentsMargins(0, 0, 0, 0)
    row.setSpacing(10)

    logo = QLabel()
    logo.setFixedSize(icon_size, icon_size)
    logo.setPixmap(render_svg_pixmap(BRAND_ICON_SVG, icon_size, icon_size, dpr=2.0))
    row.addWidget(logo, alignment=Qt.AlignmentFlag.AlignVCenter)

    col = QVBoxLayout()
    col.setContentsMargins(0, 0, 0, 0)
    col.setSpacing(2)

    top_row = QHBoxLayout()
    top_row.setContentsMargins(0, 0, 0, 0)
    top_row.setSpacing(5)

    wordmark = QLabel(
        f"<span style='font-size:{title_px}px;font-weight:900;letter-spacing:-0.2px;'>"
        "<span style='color:#2E241E;'>Exam</span>"
        "<span style='color:#F05252;'>Hub</span></span>"
    )
    wordmark.setTextFormat(Qt.TextFormat.RichText)
    wordmark.setStyleSheet("border: none; background: transparent;")
    top_row.addWidget(wordmark)

    studio_pill = QLabel("STUDIO")
    studio_pill.setStyleSheet(
        "background-color: #FEF3C7; border: 1.5px solid #FCD34D; color: #B45309; "
        "border-radius: 7px; padding: 1px 6px; font-size: 9px; font-weight: 800; letter-spacing: 0.6px;"
    )
    top_row.addWidget(studio_pill, alignment=Qt.AlignmentFlag.AlignVCenter)
    top_row.addStretch(1)
    col.addLayout(top_row)

    sub_lbl = QLabel(subtitle)
    sub_lbl.setStyleSheet(
        "font-size: 11px; font-weight: 600; color: #7D6D60; border: none; background: transparent;"
    )
    col.addWidget(sub_lbl)

    row.addLayout(col, 1)
    return wrap
