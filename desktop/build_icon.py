from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image
from PyQt6.QtCore import QByteArray, Qt
from PyQt6.QtGui import QGuiApplication, QImage, QPainter
from PyQt6.QtSvg import QSvgRenderer

from desktop.theme import BRAND_ICON_SVG

ASSETS_DIR = Path(__file__).resolve().parent / "assets"
PNG_OUT = ASSETS_DIR / "examhub_studio.png"
ICO_OUT = ASSETS_DIR / "examhub_studio.ico"


def export_brand_icons() -> tuple[Path, Path]:
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    app = QGuiApplication.instance() or QGuiApplication(sys.argv[:1])
    _ = app

    img = QImage(256, 256, QImage.Format.Format_RGBA8888)
    img.fill(Qt.GlobalColor.transparent)
    renderer = QSvgRenderer(QByteArray(BRAND_ICON_SVG.encode("utf-8")))
    painter = QPainter(img)
    painter.setRenderHint(QPainter.RenderHint.Antialiasing)
    renderer.render(painter)
    painter.end()

    img.save(str(PNG_OUT), "PNG")

    pil_img = Image.open(PNG_OUT).convert("RGBA")
    sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    pil_img.save(ICO_OUT, format="ICO", sizes=sizes)
    return PNG_OUT, ICO_OUT


if __name__ == "__main__":
    png_path, ico_path = export_brand_icons()
    print("EXPORTED_PNG:", png_path)
    print("EXPORTED_ICO:", ico_path)
