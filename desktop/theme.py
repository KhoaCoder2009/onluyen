from __future__ import annotations

from pathlib import Path

from PyQt6.QtCore import QByteArray, Qt
from PyQt6.QtGui import QIcon, QPainter, QPixmap
from PyQt6.QtSvg import QSvgRenderer

_CHEVRON_PATH = (Path(__file__).resolve().parent / "assets" / "chevron_down.svg").as_posix()

# Soft UI Pastel Design System (matching EXAMHUB Web):
# Canvas: #FFF9F5, Secondary: #F7F7FC, Card: #FFFFFF, Soft Border: #ECE8F2,
# Heading: #303247, Body: #55576A, Muted: #6E7085,
# Primary Lavender: #8175D8 (Hover #6D60C5, Soft #E9E2FF, Ink #5346A8).

APP_STYLESHEET = f"""
* {{
    font-family: "Be Vietnam Pro", "Segoe UI", system-ui, sans-serif;
}}

QMainWindow, QDialog {{
    background-color: #FFF9F5;
    color: #303247;
}}

QWidget#CentralCanvas, QWidget#ScrollContent, QWidget#WhitePage {{
    background-color: #FFF9F5;
}}

QFrame#SidebarRail {{
    background-color: #FFFFFF;
    border-right: 1.5px solid #ECE8F2;
}}

QFrame#TopBar {{
    background-color: #FFFFFF;
    border-bottom: 1.5px solid #ECE8F2;
}}

QFrame#HeaderBand {{
    background-color: #F5F2FF;
    border: 1.5px solid #DDD4FB;
    border-radius: 18px;
}}

QFrame#SwitcherStrip {{
    background-color: #FFFFFF;
    border-bottom: 1.5px solid #ECE8F2;
}}

QFrame#HairlineCard {{
    background-color: #FFFFFF;
    border: 1.5px solid #ECE8F2;
    border-radius: 16px;
}}

QFrame#HairlineCard:hover {{
    border-color: #DCD5EA;
    background-color: #FFFFFF;
}}

QFrame#HairlineLedger {{
    background-color: #FFFFFF;
    border: 1.5px solid #ECE8F2;
    border-radius: 16px;
}}

QFrame#LedgerRow {{
    background-color: transparent;
    border-bottom: 1px solid #ECE8F2;
}}

QFrame#LedgerRowLast {{
    background-color: transparent;
    border-bottom: none;
}}

QFrame#AccessCodeStrip {{
    background-color: #FFFFFF;
    border: 1.5px solid #ECE8F2;
    border-radius: 16px;
}}

QFrame#SubtlePanel {{
    background-color: #F7F7FC;
    border: 1.5px solid #ECE8F2;
    border-radius: 14px;
}}

QFrame#ErrorBanner {{
    background-color: #FFE1EC;
    border: 1.5px solid #F8C6D8;
    border-radius: 12px;
}}

QFrame#SuccessBanner {{
    background-color: #DDF5E9;
    border: 1.5px solid #BEEBD4;
    border-radius: 12px;
}}

QFrame#WarningBanner {{
    background-color: #FFF1C9;
    border: 1.5px solid #F6E0A2;
    border-radius: 12px;
}}

QFrame#PaletteRail {{
    background-color: #FFFFFF;
    border-left: 1.5px solid #ECE8F2;
}}

QFrame#DividerH {{
    background-color: #ECE8F2;
    max-height: 1px;
    min-height: 1px;
}}

QLabel {{
    color: #303247;
    background: transparent;
}}

QLabel#PageTitle {{
    font-size: 23px;
    font-weight: 800;
    color: #303247;
}}

QLabel#SectionTitle {{
    font-size: 16.5px;
    font-weight: 700;
    color: #303247;
}}

QLabel#MutedText {{
    font-size: 13px;
    color: #55576A;
}}

QLabel#SubtleMeta {{
    font-size: 12px;
    color: #6E7085;
}}

QLabel#SidebarSectionLabel {{
    font-size: 10.5px;
    font-weight: 800;
    color: #6E7085;
    letter-spacing: 0.7px;
}}

QLabel#MonoMetric {{
    font-family: "JetBrains Mono", "Consolas", monospace;
    font-weight: 700;
}}

QLineEdit, QPlainTextEdit, QComboBox {{
    background-color: #F7F7FC;
    border: 1.5px solid #ECE8F2;
    border-radius: 12px;
    padding: 7px 12px;
    font-size: 13px;
    color: #303247;
    selection-background-color: #E9E2FF;
    selection-color: #5346A8;
}}

QLineEdit:focus, QPlainTextEdit:focus, QComboBox:focus {{
    background-color: #FFFFFF;
    border: 1.5px solid #8175D8;
}}

QComboBox {{
    padding-right: 30px;
}}

QComboBox::drop-down {{
    border: none;
    width: 28px;
    background: transparent;
}}

QComboBox::down-arrow {{
    image: url({_CHEVRON_PATH});
    width: 14px;
    height: 14px;
}}

QComboBox QAbstractItemView {{
    background-color: #FFFFFF;
    border: 1.5px solid #ECE8F2;
    border-radius: 12px;
    selection-background-color: #E9E2FF;
    selection-color: #5346A8;
    padding: 4px;
    outline: none;
}}

QPushButton {{
    border-radius: 12px;
    padding: 7px 15px;
    font-size: 13px;
    font-weight: 700;
    border: 1.5px solid transparent;
    background-color: transparent;
    color: #303247;
}}

QPushButton#PrimaryButton {{
    background-color: #8175D8;
    color: #FFFFFF;
    border: 1.5px solid #7366CC;
}}

QPushButton#PrimaryButton:hover {{
    background-color: #6D60C5;
}}

QPushButton#PrimaryButton:pressed {{
    background-color: #5F52B6;
}}

QPushButton#PrimaryButton:disabled {{
    background-color: #C9C2EE;
    border-color: #C9C2EE;
    color: #FFFFFF;
}}

QPushButton#SecondaryButton {{
    background-color: #FFFFFF;
    color: #303247;
    border: 1.5px solid #ECE8F2;
}}

QPushButton#SecondaryButton:hover {{
    background-color: #F7F7FC;
    border-color: #DCD5EA;
}}

QPushButton#SecondaryButton:pressed {{
    background-color: #EFEBF8;
}}

QPushButton#GhostButton {{
    background-color: transparent;
    color: #55576A;
    border: 1.5px solid transparent;
}}

QPushButton#GhostButton:hover {{
    background-color: #F7F7FC;
    color: #303247;
}}

QPushButton#NavButton {{
    text-align: left;
    padding: 9px 12px;
    border-radius: 13px;
    font-size: 13px;
    font-weight: 600;
    color: #55576A;
    border: 1.5px solid transparent;
    background-color: transparent;
}}

QPushButton#NavButton:hover {{
    background-color: #F7F7FC;
    color: #303247;
}}

QPushButton#NavButtonActive {{
    text-align: left;
    padding: 9px 12px;
    border-radius: 13px;
    font-size: 13px;
    font-weight: 700;
    color: #5346A8;
    background-color: #E9E2FF;
    border: 1.5px solid #DDD4FB;
}}

QPushButton#SubjectRailBtn {{
    text-align: left;
    padding: 7px 10px;
    border-radius: 11px;
    font-size: 12.5px;
    font-weight: 600;
    color: #55576A;
    border: 1.5px solid transparent;
}}

QPushButton#SubjectRailBtn:hover {{
    background-color: #F7F7FC;
    color: #303247;
}}

QPushButton#SubjectRailBtnActive {{
    text-align: left;
    padding: 7px 10px;
    border-radius: 11px;
    font-size: 12.5px;
    font-weight: 700;
    color: #5346A8;
    background-color: #E9E2FF;
    border: 1.5px solid #DDD4FB;
}}

QPushButton#SegmentButton {{
    padding: 6px 12px;
    border-radius: 10px;
    font-size: 12px;
    font-weight: 600;
    color: #55576A;
    border: 1.5px solid transparent;
    background-color: transparent;
}}

QPushButton#SegmentButton:hover {{
    color: #303247;
    background-color: rgba(255, 255, 255, 0.7);
}}

QPushButton#SegmentButtonActive {{
    padding: 6px 12px;
    border-radius: 10px;
    font-size: 12px;
    font-weight: 700;
    color: #5346A8;
    background-color: #FFFFFF;
    border: 1.5px solid #DDD4FB;
}}

QPushButton#SwitcherTab {{
    padding: 9px 14px;
    border: none;
    border-bottom: 2.5px solid transparent;
    border-top-left-radius: 12px;
    border-top-right-radius: 12px;
    border-bottom-left-radius: 0px;
    border-bottom-right-radius: 0px;
    font-size: 12.5px;
    font-weight: 600;
    color: #55576A;
}}

QPushButton#SwitcherTab:hover {{
    color: #303247;
    background-color: #F7F7FC;
    border-bottom: 2.5px solid #DCD5EA;
}}

QPushButton#SwitcherTabActive {{
    padding: 9px 14px;
    border: none;
    border-bottom: 2.5px solid #8175D8;
    border-top-left-radius: 12px;
    border-top-right-radius: 12px;
    border-bottom-left-radius: 0px;
    border-bottom-right-radius: 0px;
    background-color: #F5F2FF;
    font-size: 12.5px;
    font-weight: 700;
    color: #5346A8;
}}

QPushButton#LinkButton {{
    border: none;
    padding: 2px 4px;
    background: transparent;
    color: #55576A;
    font-size: 12.5px;
    font-weight: 700;
    text-align: left;
}}

QPushButton#LinkButton:hover {{
    color: #8175D8;
}}

QCheckBox {{
    spacing: 8px;
    font-size: 13px;
    color: #303247;
    font-weight: 500;
}}

QScrollArea {{
    border: none;
    background-color: transparent;
}}

QScrollBar:vertical {{
    background: transparent;
    width: 8px;
    margin: 2px;
}}

QScrollBar::handle:vertical {{
    background: #DAD5E8;
    border-radius: 4px;
    min-height: 28px;
}}

QScrollBar::handle:vertical:hover {{
    background: #BFB7DA;
}}

QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical,
QScrollBar::add-page:vertical, QScrollBar::sub-page:vertical {{
    background: none;
    height: 0px;
}}

QScrollBar:horizontal {{
    background: transparent;
    height: 8px;
    margin: 2px;
}}

QScrollBar::handle:horizontal {{
    background: #DAD5E8;
    border-radius: 4px;
    min-width: 24px;
}}

QScrollBar::add-line:horizontal, QScrollBar::sub-line:horizontal,
QScrollBar::add-page:horizontal, QScrollBar::sub-page:horizontal {{
    background: none;
    width: 0px;
}}
"""

# Exact Soft UI Pastel mapping matching src/lib/subjects-meta.ts
SUBJECT_PALETTES: dict[str, dict[str, str]] = {
    "calculator": {"bg": "#E9E2FF", "soft": "#F5F2FF", "border": "#DDD4FB", "ink": "#5346A8", "accent": "#8175D8"},
    "atom":       {"bg": "#DDEEFF", "soft": "#F0F7FF", "border": "#C5E0FA", "ink": "#1F5B94", "accent": "#5D9EE5"},
    "flask":      {"bg": "#DDF5E9", "soft": "#EFFBF5", "border": "#BEEBD4", "ink": "#1F6E4C", "accent": "#56B98C"},
    "landmark":   {"bg": "#FFF1C9", "soft": "#FFF9E8", "border": "#F6E0A2", "ink": "#83580D", "accent": "#E7AE52"},
    "dna":        {"bg": "#FFE1EC", "soft": "#FFF1F6", "border": "#F8C6D8", "ink": "#9E2F5A", "accent": "#E97880"},
    "terminal":   {"bg": "#E5E8FF", "soft": "#F2F4FF", "border": "#CED4FC", "ink": "#3E47A6", "accent": "#717CE0"},
    "languages":  {"bg": "#FFE5D9", "soft": "#FFF3ED", "border": "#FBD1BE", "ink": "#9A4624", "accent": "#E78A61"},
    "book":       {"bg": "#E9E2FF", "soft": "#F5F2FF", "border": "#DDD4FB", "ink": "#5346A8", "accent": "#8175D8"},
}


def get_subject_palette(icon_key: str) -> dict[str, str]:
    return SUBJECT_PALETTES.get(icon_key, SUBJECT_PALETTES["book"])


# Soft UI 2.5D Lavender Brand Emblem (matching Web BrandLogo.tsx)
BRAND_ICON_SVG = """
<svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg">
  <rect x="6" y="6" width="116" height="116" rx="34" fill="#8175D8"/>
  <rect x="10" y="10" width="108" height="108" rx="30" fill="#8D82E0"/>
  <rect x="30" y="27" width="68" height="74" rx="16" fill="#FFF9F5"/>
  <rect x="42" y="42" width="44" height="8.5" rx="4.2" fill="#DDD4FB"/>
  <rect x="42" y="58" width="30" height="8" rx="4" fill="#E9E2FF"/>
  <circle cx="80" cy="82" r="16" fill="#56B98C"/>
  <path d="M72.5 82.5 L77.5 87.5 L88 76.5" fill="none" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
"""

# Soft UI 2.5D Academic Composition for Student Home Banner (matching WelcomeAcademicArt)
MASCOT_HEADER_SVG = """
<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg">
  <rect x="116" y="18" width="96" height="96" rx="28" fill="#DDEEFF" transform="rotate(8 164 66)"/>
  <rect x="26" y="88" width="84" height="46" rx="20" fill="#FFE5D9" transform="rotate(-6 68 111)"/>
  <rect x="64" y="24" width="112" height="112" rx="24" fill="#FFFFFF" stroke="#DDD4FB" stroke-width="2.5"/>
  <rect x="82" y="42" width="48" height="10" rx="5" fill="#8175D8"/>
  <rect x="82" y="60" width="76" height="8" rx="4" fill="#E9E2FF"/>
  <rect x="82" y="76" width="60" height="8" rx="4" fill="#F1EEF9"/>
  <rect x="144" y="88" width="48" height="48" rx="16" fill="#DDF5E9" stroke="#BEEBD4" stroke-width="2.5"/>
  <path d="M159 112 L166 119 L179 105" fill="none" stroke="#1F6E4C" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="52" cy="48" r="14" fill="#FFF1C9" stroke="#F6E0A2" stroke-width="2.5"/>
  <path d="M52 42 V54 M46 48 H58" fill="none" stroke="#83580D" stroke-width="2.6" stroke-linecap="round"/>
</svg>
"""

# Soft UI Pastel Completion Seal for Result View
MASCOT_CHEER_SVG = """
<svg viewBox="0 0 110 110" xmlns="http://www.w3.org/2000/svg">
  <circle cx="55" cy="55" r="46" fill="#E9E2FF" stroke="#DDD4FB" stroke-width="2.5"/>
  <circle cx="55" cy="55" r="34" fill="#DDF5E9" stroke="#BEEBD4" stroke-width="2.5"/>
  <path d="M39 55 L50 66 L72 43" fill="none" stroke="#1F6E4C" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="22" cy="24" r="6" fill="#FFF1C9" stroke="#F6E0A2" stroke-width="2"/>
  <circle cx="90" cy="28" r="5" fill="#FFE5D9" stroke="#FBD1BE" stroke-width="2"/>
  <circle cx="88" cy="86" r="5.5" fill="#DDEEFF" stroke="#C5E0FA" stroke-width="2"/>
</svg>
"""

CARTOON_SUBJECT_ICONS: dict[str, str] = {
    "calculator": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <rect x="5" y="3" width="18" height="22" rx="4.5" fill="#FFFFFF" stroke="#5346A8" stroke-width="1.8"/>
      <rect x="8" y="6.5" width="12" height="4.5" rx="1.5" fill="#E9E2FF" stroke="#8175D8" stroke-width="1.3"/>
      <circle cx="9.5" cy="15" r="1.4" fill="#8175D8"/><circle cx="14" cy="15" r="1.4" fill="#8175D8"/>
      <circle cx="9.5" cy="19.5" r="1.4" fill="#8175D8"/><circle cx="14" cy="19.5" r="1.4" fill="#8175D8"/>
      <rect x="17" y="13.8" width="3" height="7" rx="1.2" fill="#5346A8"/>
    </svg>""",
    "atom": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="14" cy="14" rx="10" ry="4.2" transform="rotate(35 14 14)" fill="none" stroke="#1F5B94" stroke-width="1.9"/>
      <ellipse cx="14" cy="14" rx="10" ry="4.2" transform="rotate(-35 14 14)" fill="none" stroke="#5D9EE5" stroke-width="1.9"/>
      <circle cx="14" cy="14" r="3.2" fill="#5D9EE5" stroke="#1F5B94" stroke-width="1.4"/>
      <circle cx="21" cy="9" r="1.8" fill="#1F5B94"/>
    </svg>""",
    "flask": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <path d="M11 4 H17 V10 L22 20 C23 22 21.5 24 19.5 24 H8.5 C6.5 24 5 22 6 20 L11 10 Z"
            fill="#FFFFFF" stroke="#1F6E4C" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M7.5 18 H20.5 L21.4 20.5 C22 22 21 23 19.3 23 H8.7 C7 23 6 22 6.6 20.5 Z" fill="#56B98C"/>
      <line x1="9.5" y1="4" x2="18.5" y2="4" stroke="#1F6E4C" stroke-width="2" stroke-linecap="round"/>
      <circle cx="12.5" cy="14.5" r="1.3" fill="#1F6E4C"/>
    </svg>""",
    "landmark": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <polygon points="14,4 4,10 24,10" fill="#E7AE52" stroke="#83580D" stroke-width="1.7" stroke-linejoin="round"/>
      <rect x="6" y="10" width="16" height="11" fill="#FFFFFF" stroke="#83580D" stroke-width="1.6"/>
      <line x1="10" y1="10" x2="10" y2="21" stroke="#83580D" stroke-width="1.6"/>
      <line x1="14" y1="10" x2="14" y2="21" stroke="#83580D" stroke-width="1.6"/>
      <line x1="18" y1="10" x2="18" y2="21" stroke="#83580D" stroke-width="1.6"/>
      <rect x="4" y="21" width="20" height="3" rx="1.2" fill="#E7AE52" stroke="#83580D" stroke-width="1.6"/>
    </svg>""",
    "dna": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <line x1="9" y1="8" x2="19" y2="8" stroke="#E97880" stroke-width="2" stroke-linecap="round"/>
      <line x1="9" y1="14" x2="19" y2="14" stroke="#9E2F5A" stroke-width="2" stroke-linecap="round"/>
      <line x1="9" y1="20" x2="19" y2="20" stroke="#E97880" stroke-width="2" stroke-linecap="round"/>
      <path d="M8 4 C8 10, 20 12, 20 18 C20 21, 18 23, 18 24" fill="none" stroke="#9E2F5A" stroke-width="2" stroke-linecap="round"/>
      <path d="M20 4 C20 10, 8 12, 8 18 C8 21, 10 23, 10 24" fill="none" stroke="#E97880" stroke-width="2" stroke-linecap="round"/>
    </svg>""",
    "terminal": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="5" width="20" height="16" rx="4" fill="#FFFFFF" stroke="#3E47A6" stroke-width="1.8"/>
      <path d="M8 10 L12 13 L8 16" fill="none" stroke="#3E47A6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="14" y1="16" x2="20" y2="16" stroke="#717CE0" stroke-width="2" stroke-linecap="round"/>
      <rect x="10" y="21" width="8" height="3" rx="1" fill="#717CE0"/>
    </svg>""",
    "languages": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="5" width="14" height="12" rx="4" fill="#FFE5D9" stroke="#9A4624" stroke-width="1.7"/>
      <rect x="11" y="12" width="13" height="11" rx="4" fill="#FFFFFF" stroke="#9A4624" stroke-width="1.7"/>
      <circle cx="15" cy="17.5" r="1.2" fill="#E78A61"/><circle cx="18" cy="17.5" r="1.2" fill="#E78A61"/>
      <circle cx="21" cy="17.5" r="1.2" fill="#E78A61"/>
      <line x1="8" y1="10" x2="14" y2="10" stroke="#9A4624" stroke-width="1.8" stroke-linecap="round"/>
    </svg>""",
    "book": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <rect x="6" y="4" width="16" height="20" rx="3.5" fill="#E9E2FF" stroke="#5346A8" stroke-width="1.8"/>
      <line x1="10" y1="4" x2="10" y2="24" stroke="#5346A8" stroke-width="1.6"/>
      <rect x="13" y="9" width="6" height="4" rx="1" fill="#FFFFFF" stroke="#8175D8" stroke-width="1.3"/>
    </svg>""",
}

SUBJECT_SCENE_SVGS: dict[str, str] = {
    "calculator": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="18" fill="#F5F2FF" stroke="#DDD4FB" stroke-width="1.8"/>
      <line x1="34" y1="92" x2="146" y2="92" stroke="#8175D8" stroke-width="1.8" stroke-linecap="round" opacity="0.5"/>
      <line x1="48" y1="26" x2="48" y2="102" stroke="#8175D8" stroke-width="1.8" stroke-linecap="round" opacity="0.5"/>
      <path d="M 38 84 C 66 24, 98 98, 140 30" fill="none" stroke="#8175D8" stroke-width="3" stroke-linecap="round"/>
      <circle cx="68" cy="48" r="5" fill="#FFF1C9" stroke="#83580D" stroke-width="1.6"/>
      <circle cx="104" cy="70" r="5" fill="#E9E2FF" stroke="#5346A8" stroke-width="1.6"/>
    </svg>""",
    "atom": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="18" fill="#F0F7FF" stroke="#C5E0FA" stroke-width="1.8"/>
      <ellipse cx="90" cy="62" rx="50" ry="19" transform="rotate(-24 90 62)" fill="none" stroke="#5D9EE5" stroke-width="2.2"/>
      <ellipse cx="90" cy="62" rx="50" ry="19" transform="rotate(36 90 62)" fill="none" stroke="#1F5B94" stroke-width="1.8" opacity="0.65"/>
      <circle cx="90" cy="62" r="8" fill="#DDEEFF" stroke="#1F5B94" stroke-width="2"/>
      <circle cx="132" cy="43" r="4" fill="#5D9EE5"/>
    </svg>""",
    "flask": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="18" fill="#EFFBF5" stroke="#BEEBD4" stroke-width="1.8"/>
      <path d="M76 28 H104 V48 L122 86 C125 93 120 98 112 98 H68 C60 98 55 93 58 86 L76 48 Z"
            fill="#FFFFFF" stroke="#1F6E4C" stroke-width="2" stroke-linejoin="round"/>
      <path d="M62 76 H118 L122 86 C124 92 119 96 112 96 H68 C61 96 56 92 58 86 Z" fill="#56B98C" opacity="0.85"/>
      <line x1="72" y1="28" x2="108" y2="28" stroke="#1F6E4C" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="86" cy="62" r="3.5" fill="#DDF5E9" stroke="#1F6E4C" stroke-width="1.4"/>
      <circle cx="98" cy="52" r="4.5" fill="#FFF1C9" stroke="#83580D" stroke-width="1.4"/>
    </svg>""",
    "landmark": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="18" fill="#FFF9E8" stroke="#F6E0A2" stroke-width="1.8"/>
      <polygon points="90,26 46,48 134,48" fill="#FFF1C9" stroke="#83580D" stroke-width="2" stroke-linejoin="round"/>
      <rect x="54" y="48" width="72" height="40" fill="#FFFFFF" stroke="#83580D" stroke-width="1.8"/>
      <line x1="72" y1="48" x2="72" y2="88" stroke="#E7AE52" stroke-width="2.2"/>
      <line x1="90" y1="48" x2="90" y2="88" stroke="#E7AE52" stroke-width="2.2"/>
      <line x1="108" y1="48" x2="108" y2="88" stroke="#E7AE52" stroke-width="2.2"/>
      <rect x="44" y="88" width="92" height="8" rx="3" fill="#E7AE52"/>
    </svg>""",
    "dna": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="18" fill="#FFF1F6" stroke="#F8C6D8" stroke-width="1.8"/>
      <line x1="56" y1="44" x2="56" y2="80" stroke="#F8C6D8" stroke-width="3" stroke-linecap="round"/>
      <line x1="78" y1="48" x2="78" y2="76" stroke="#E97880" stroke-width="3" stroke-linecap="round"/>
      <line x1="102" y1="48" x2="102" y2="76" stroke="#F8C6D8" stroke-width="3" stroke-linecap="round"/>
      <line x1="124" y1="44" x2="124" y2="80" stroke="#E97880" stroke-width="3" stroke-linecap="round"/>
      <path d="M 38 34 C 68 34, 68 90, 98 90 C 128 90, 128 34, 148 34" fill="none" stroke="#9E2F5A" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M 38 90 C 68 90, 68 34, 98 34 C 128 34, 128 90, 148 90" fill="none" stroke="#E97880" stroke-width="2.6" stroke-linecap="round"/>
    </svg>""",
    "terminal": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="18" fill="#F2F4FF" stroke="#CED4FC" stroke-width="1.8"/>
      <rect x="44" y="28" width="92" height="62" rx="10" fill="#FFFFFF" stroke="#3E47A6" stroke-width="2"/>
      <rect x="44" y="28" width="92" height="14" rx="8" fill="#E5E8FF"/>
      <circle cx="55" cy="35" r="2.4" fill="#E7AE52"/><circle cx="63" cy="35" r="2.4" fill="#56B98C"/>
      <polyline points="62,56 54,63 62,70" fill="none" stroke="#3E47A6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <polyline points="82,56 90,63 82,70" fill="none" stroke="#3E47A6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="98" y1="70" x2="118" y2="70" stroke="#717CE0" stroke-width="2.8" stroke-linecap="round"/>
    </svg>""",
    "languages": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="18" fill="#FFF3ED" stroke="#FBD1BE" stroke-width="1.8"/>
      <circle cx="72" cy="62" r="26" fill="#FFFFFF" stroke="#9A4624" stroke-width="2"/>
      <ellipse cx="72" cy="62" rx="12" ry="26" fill="none" stroke="#E78A61" stroke-width="1.8"/>
      <line x1="46" y1="62" x2="98" y2="62" stroke="#E78A61" stroke-width="1.8"/>
      <rect x="94" y="34" width="52" height="32" rx="10" fill="#FFE5D9" stroke="#9A4624" stroke-width="1.8"/>
      <circle cx="110" cy="50" r="2.4" fill="#9A4624"/><circle cx="120" cy="50" r="2.4" fill="#9A4624"/>
      <circle cx="130" cy="50" r="2.4" fill="#9A4624"/>
    </svg>""",
    "default": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="18" fill="#F5F2FF" stroke="#DDD4FB" stroke-width="1.8"/>
      <rect x="52" y="30" width="76" height="64" rx="12" fill="#FFFFFF" stroke="#DDD4FB" stroke-width="2"/>
      <line x1="68" y1="50" x2="112" y2="50" stroke="#8175D8" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="68" y1="64" x2="104" y2="64" stroke="#E7AE52" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="68" y1="78" x2="96" y2="78" stroke="#56B98C" stroke-width="2.6" stroke-linecap="round"/>
    </svg>""",
}


def render_svg_pixmap(svg_markup: str, width: int, height: int, dpr: float = 2.0) -> QPixmap:
    pw = max(1, int(width * dpr))
    ph = max(1, int(height * dpr))
    pix = QPixmap(pw, ph)
    pix.fill(Qt.GlobalColor.transparent)
    renderer = QSvgRenderer(QByteArray(svg_markup.encode("utf-8")))
    painter = QPainter(pix)
    painter.setRenderHint(QPainter.RenderHint.Antialiasing)
    renderer.render(painter)
    painter.end()
    pix.setDevicePixelRatio(dpr)
    return pix


def create_brand_icon() -> QIcon:
    ico_path = Path(__file__).resolve().parent / "assets" / "examhub_studio.ico"
    if ico_path.exists():
        icon = QIcon(str(ico_path))
        if not icon.isNull():
            return icon
    icon = QIcon()
    for sz in (16, 24, 32, 48, 64, 128, 256):
        icon.addPixmap(render_svg_pixmap(BRAND_ICON_SVG, sz, sz, dpr=1.0))
    return icon


def subject_icon_pixmap(icon_key: str, size: int = 20, color: str = "#303247") -> QPixmap:
    _ = color
    svg = CARTOON_SUBJECT_ICONS.get(icon_key) or CARTOON_SUBJECT_ICONS["book"]
    return render_svg_pixmap(svg, size, size, dpr=2.0)


def subject_geometry_pixmap(
    icon_key: str,
    width: int = 180,
    height: int = 124,
    color: str = "#303247",
    opacity: float = 1.0,
) -> QPixmap:
    _ = (color, opacity)
    svg = SUBJECT_SCENE_SVGS.get(icon_key) or SUBJECT_SCENE_SVGS["default"]
    return render_svg_pixmap(svg, width, height, dpr=2.0)


def mascot_header_pixmap(width: int = 210, height: int = 136) -> QPixmap:
    return render_svg_pixmap(MASCOT_HEADER_SVG, width, height, dpr=2.0)


def mascot_cheer_pixmap(size: int = 86) -> QPixmap:
    return render_svg_pixmap(MASCOT_CHEER_SVG, size, size, dpr=2.0)
