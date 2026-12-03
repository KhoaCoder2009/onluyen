from __future__ import annotations

from pathlib import Path

from PyQt6.QtCore import QByteArray, Qt
from PyQt6.QtGui import QIcon, QPainter, QPixmap
from PyQt6.QtSvg import QSvgRenderer

_CHEVRON_PATH = (Path(__file__).resolve().parent / "assets" / "chevron_down.svg").as_posix()

# Warm Cartoon Paper Palette ("Cozy Illustrated Study UI"):
# Warm Cream Canvas: #FFFBF2, Sidebar: #FFF5E4, Sunlit Header: #FFF3DB,
# Cards: #FFFFFF with chunky cartoon bottom border #DAC8B0,
# Espresso Ink: #2E241E / #5E4F44 / #857568, Coral CTA: #F05252.

APP_STYLESHEET = f"""
* {{
    font-family: "Segoe UI", system-ui, sans-serif;
}}

QMainWindow, QDialog {{
    background-color: #FFFBF2;
    color: #2E241E;
}}

QWidget#CentralCanvas, QWidget#ScrollContent, QWidget#WhitePage {{
    background-color: #FFFBF2;
}}

QFrame#SidebarRail {{
    background-color: #FFF5E4;
    border-right: 2px solid #EBDCCB;
}}

QFrame#TopBar {{
    background-color: #FFFFFF;
    border-bottom: 2px solid #EBDCCB;
}}

QFrame#HeaderBand {{
    background-color: #FFF3DB;
    border-bottom: 2px solid #EBDCCB;
}}

QFrame#SwitcherStrip {{
    background-color: #FFFFFF;
    border-bottom: 2px solid #EBDCCB;
}}

QFrame#HairlineCard {{
    background-color: #FFFFFF;
    border: 2px solid #E8DBC9;
    border-bottom: 4px solid #DAC8B0;
    border-radius: 16px;
}}

QFrame#HairlineCard:hover {{
    border-color: #D5C1A8;
}}

QFrame#HairlineLedger {{
    background-color: #FFFFFF;
    border: 2px solid #E8DBC9;
    border-bottom: 4px solid #DAC8B0;
    border-radius: 16px;
}}

QFrame#LedgerRow {{
    background-color: transparent;
    border-bottom: 1.5px solid #EFE4D4;
}}

QFrame#LedgerRowLast {{
    background-color: transparent;
    border-bottom: none;
}}

QFrame#AccessCodeStrip {{
    background-color: #FFF9EE;
    border: 2px solid #EADCC8;
    border-bottom: 3px solid #DCCBB3;
    border-radius: 14px;
}}

QFrame#SubtlePanel {{
    background-color: #FFF9EE;
    border: 1.5px solid #EADCC8;
    border-radius: 12px;
}}

QFrame#ErrorBanner {{
    background-color: #FFF1F2;
    border: 2px solid #FECDD3;
    border-radius: 12px;
}}

QFrame#SuccessBanner {{
    background-color: #ECFDF5;
    border: 2px solid #A7F3D0;
    border-radius: 12px;
}}

QFrame#WarningBanner {{
    background-color: #FFFBEB;
    border: 2px solid #FDE68A;
    border-radius: 12px;
}}

QFrame#PaletteRail {{
    background-color: #FFF5E4;
    border-left: 2px solid #EBDCCB;
}}

QFrame#DividerH {{
    background-color: #EFE4D4;
    max-height: 1.5px;
    min-height: 1.5px;
}}

QLabel {{
    color: #2E241E;
    background: transparent;
}}

QLabel#PageTitle {{
    font-size: 24px;
    font-weight: 800;
    color: #2E241E;
}}

QLabel#SectionTitle {{
    font-size: 17px;
    font-weight: 700;
    color: #2E241E;
}}

QLabel#MutedText {{
    font-size: 13px;
    color: #5E4F44;
}}

QLabel#SubtleMeta {{
    font-size: 12px;
    color: #7D6D60;
}}

QLabel#SidebarSectionLabel {{
    font-size: 10px;
    font-weight: 800;
    color: #857568;
    letter-spacing: 0.6px;
}}

QLabel#MonoMetric {{
    font-family: "Consolas", monospace;
    font-weight: 700;
}}

QLineEdit, QPlainTextEdit, QComboBox {{
    background-color: #FFFFFF;
    border: 2px solid #E2D5C3;
    border-radius: 11px;
    padding: 7px 12px;
    font-size: 13px;
    color: #2E241E;
    selection-background-color: #FFE4DE;
    selection-color: #BD2828;
}}

QLineEdit:focus, QPlainTextEdit:focus, QComboBox:focus {{
    border: 2px solid #F05252;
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
    border: 2px solid #E2D5C3;
    border-radius: 11px;
    selection-background-color: #FFF3DB;
    selection-color: #2E241E;
    padding: 4px;
    outline: none;
}}

QPushButton {{
    border-radius: 12px;
    padding: 7px 15px;
    font-size: 13px;
    font-weight: 700;
    border: 2px solid transparent;
    background-color: transparent;
    color: #2E241E;
}}

QPushButton#PrimaryButton {{
    background-color: #F05252;
    color: #FFFFFF;
    border: 2px solid #D93B3B;
    border-bottom: 4px solid #BD2828;
}}

QPushButton#PrimaryButton:hover {{
    background-color: #FA6363;
}}

QPushButton#PrimaryButton:pressed {{
    border-bottom: 2px solid #BD2828;
    padding-top: 9px;
}}

QPushButton#PrimaryButton:disabled {{
    background-color: #F8B4B4;
    border-color: #F39696;
    border-bottom: 3px solid #E98080;
    color: #FFFFFF;
}}

QPushButton#SecondaryButton {{
    background-color: #FFFFFF;
    color: #2E241E;
    border: 2px solid #DFD1BE;
    border-bottom: 4px solid #C9B79F;
}}

QPushButton#SecondaryButton:hover {{
    background-color: #FFF9EE;
    border-color: #CDBBA3;
}}

QPushButton#SecondaryButton:pressed {{
    border-bottom: 2px solid #C9B79F;
    padding-top: 9px;
}}

QPushButton#GhostButton {{
    background-color: transparent;
    color: #5E4F44;
    border: 2px solid transparent;
}}

QPushButton#GhostButton:hover {{
    background-color: #F5E9D8;
    color: #2E241E;
}}

QPushButton#NavButton {{
    text-align: left;
    padding: 8px 12px;
    border-radius: 11px;
    font-size: 13px;
    font-weight: 600;
    color: #5E4F44;
    border: 2px solid transparent;
    background-color: transparent;
}}

QPushButton#NavButton:hover {{
    background-color: #F9ECDA;
    color: #2E241E;
}}

QPushButton#NavButtonActive {{
    text-align: left;
    padding: 8px 12px;
    border-radius: 11px;
    font-size: 13px;
    font-weight: 700;
    color: #C2410C;
    background-color: #FFE9D2;
    border: 2px solid #F6BE92;
}}

QPushButton#SubjectRailBtn {{
    text-align: left;
    padding: 6px 10px;
    border-radius: 9px;
    font-size: 12.5px;
    font-weight: 600;
    color: #5E4F44;
    border: 1.5px solid transparent;
}}

QPushButton#SubjectRailBtn:hover {{
    background-color: #F9ECDA;
    color: #2E241E;
}}

QPushButton#SubjectRailBtnActive {{
    text-align: left;
    padding: 6px 10px;
    border-radius: 9px;
    font-size: 12.5px;
    font-weight: 700;
    color: #C2410C;
    background-color: #FFE9D2;
    border: 1.5px solid #F6BE92;
}}

QPushButton#SegmentButton {{
    padding: 6px 11px;
    border-radius: 9px;
    font-size: 12px;
    font-weight: 600;
    color: #5E4F44;
    border: 2px solid transparent;
    background-color: transparent;
}}

QPushButton#SegmentButton:hover {{
    color: #2E241E;
    background-color: #EDE0CD;
}}

QPushButton#SegmentButtonActive {{
    padding: 6px 11px;
    border-radius: 9px;
    font-size: 12px;
    font-weight: 700;
    color: #2E241E;
    background-color: #FFFFFF;
    border: 2px solid #DFD1BE;
    border-bottom: 3px solid #CAB9A1;
}}

QPushButton#SwitcherTab {{
    padding: 9px 12px;
    border: none;
    border-bottom: 3px solid transparent;
    border-top-left-radius: 10px;
    border-top-right-radius: 10px;
    border-bottom-left-radius: 0px;
    border-bottom-right-radius: 0px;
    font-size: 12.5px;
    font-weight: 600;
    color: #5E4F44;
}}

QPushButton#SwitcherTab:hover {{
    color: #2E241E;
    background-color: #FFF8ED;
    border-bottom: 3px solid #DFD1BE;
}}

QPushButton#SwitcherTabActive {{
    padding: 9px 12px;
    border: none;
    border-bottom: 3px solid #F05252;
    border-top-left-radius: 10px;
    border-top-right-radius: 10px;
    border-bottom-left-radius: 0px;
    border-bottom-right-radius: 0px;
    background-color: #FFF3EB;
    font-size: 12.5px;
    font-weight: 700;
    color: #D93B3B;
}}

QPushButton#LinkButton {{
    border: none;
    padding: 2px 4px;
    background: transparent;
    color: #5E4F44;
    font-size: 12.5px;
    font-weight: 700;
    text-align: left;
}}

QPushButton#LinkButton:hover {{
    color: #D93B3B;
}}

QCheckBox {{
    spacing: 8px;
    font-size: 13px;
    color: #2E241E;
    font-weight: 500;
}}

QScrollArea {{
    border: none;
    background-color: transparent;
}}

QScrollBar:vertical {{
    background: transparent;
    width: 9px;
    margin: 2px;
}}

QScrollBar::handle:vertical {{
    background: #DDD0BE;
    border-radius: 4px;
    min-height: 28px;
}}

QScrollBar::handle:vertical:hover {{
    background: #C5B39B;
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
    background: #DDD0BE;
    border-radius: 4px;
    min-width: 24px;
}}

QScrollBar::add-line:horizontal, QScrollBar::sub-line:horizontal,
QScrollBar::add-page:horizontal, QScrollBar::sub-page:horizontal {{
    background: none;
    width: 0px;
}}
"""

SUBJECT_PALETTES: dict[str, dict[str, str]] = {
    "calculator": {"bg": "#E0F2FE", "border": "#93C5FD", "bottom": "#7DD3FC", "accent": "#0284C7"},
    "atom": {"bg": "#EDE9FE", "border": "#C4B5FD", "bottom": "#A78BFA", "accent": "#7C3AED"},
    "flask": {"bg": "#DCFCE7", "border": "#86EFAC", "bottom": "#6EE7B7", "accent": "#059669"},
    "landmark": {"bg": "#FEF3C7", "border": "#FCD34D", "bottom": "#FBBF24", "accent": "#D97706"},
    "dna": {"bg": "#FCE7F3", "border": "#F9A8D4", "bottom": "#F472B6", "accent": "#DB2777"},
    "terminal": {"bg": "#E0E7FF", "border": "#A5B4FC", "bottom": "#818CF8", "accent": "#4F46E5"},
    "languages": {"bg": "#FFEDD5", "border": "#FDBA74", "bottom": "#FB923C", "accent": "#EA580C"},
    "book": {"bg": "#FFE4E6", "border": "#FDA4AF", "bottom": "#FB7185", "accent": "#E11D48"},
}


def get_subject_palette(icon_key: str) -> dict[str, str]:
    return SUBJECT_PALETTES.get(icon_key, SUBJECT_PALETTES["book"])


# High-Detail Cute Cartoon Owl Scholar App Icon (128x128 viewBox)
BRAND_ICON_SVG = """
<svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg">
  <rect x="6" y="9" width="116" height="113" rx="30" fill="#C83232"/>
  <rect x="6" y="4" width="116" height="113" rx="30" fill="#F05252" stroke="#9F1D1D" stroke-width="3.2"/>
  <path d="M26 12 H102 C110 12 114 17 114 25 V27 C92 20 36 20 14 27 V25 C14 17 18 12 26 12 Z"
        fill="#FF867C" opacity="0.45"/>
  <!-- Corner golden sparkles -->
  <path d="M21 15 L22.6 19.4 L27 21 L22.6 22.6 L21 27 L19.4 22.6 L15 21 L19.4 19.4 Z"
        fill="#FDE047" stroke="#B45309" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M107 20 L108.6 24.4 L113 26 L108.6 27.6 L107 32 L105.4 27.6 L101 26 L105.4 24.4 Z"
        fill="#FDE047" stroke="#B45309" stroke-width="1.2" stroke-linejoin="round"/>
  <!-- Cute Owl Body -->
  <path d="M31 41 L43 47 C51 43 77 43 85 47 L97 41 L98 58 C103 69 102 92 91 102 C81 110 47 110 37 102 C26 92 25 69 30 58 Z"
        fill="#FED7AA" stroke="#2E241E" stroke-width="3.4" stroke-linejoin="round"/>
  <!-- Soft cream face mask -->
  <path d="M35 65 C35 51, 54 49, 64 57 C74 49, 93 51, 93 65 C95 85, 83 101, 64 101 C45 101, 33 85, 35 65 Z"
        fill="#FFF8EB" stroke="#2E241E" stroke-width="2.5" stroke-linejoin="round"/>
  <!-- Little wings -->
  <ellipse cx="29" cy="83" rx="6.2" ry="12.5" transform="rotate(14 29 83)"
           fill="#FDBA74" stroke="#2E241E" stroke-width="2.8"/>
  <ellipse cx="99" cy="83" rx="6.2" ry="12.5" transform="rotate(-14 99 83)"
           fill="#FDBA74" stroke="#2E241E" stroke-width="2.8"/>
  <!-- Tilted Graduation Cap -->
  <g transform="rotate(-7 64 36)">
    <path d="M44 30 V39 C52 43 76 43 84 39 V30 Z"
          fill="#2563EB" stroke="#2E241E" stroke-width="2.8" stroke-linejoin="round"/>
    <polygon points="64,13 99,25 64,36 29,25"
             fill="#3B82F6" stroke="#2E241E" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="64" cy="24" r="2.7" fill="#FBBF24" stroke="#2E241E" stroke-width="1.4"/>
    <path d="M64 24 Q83 26 92 33 L94 45" fill="none" stroke="#FBBF24" stroke-width="2.8" stroke-linecap="round"/>
    <ellipse cx="94" cy="48" rx="3.6" ry="4.6" fill="#FBBF24" stroke="#2E241E" stroke-width="1.8"/>
  </g>
  <!-- Big expressive eyes with dark glasses -->
  <circle cx="49" cy="69" r="13.5" fill="#FFFFFF" stroke="#2E241E" stroke-width="3.2"/>
  <circle cx="79" cy="69" r="13.5" fill="#FFFFFF" stroke="#2E241E" stroke-width="3.2"/>
  <path d="M62 68 Q64 65 66 68" fill="none" stroke="#2E241E" stroke-width="3" stroke-linecap="round"/>
  <circle cx="50.5" cy="70" r="6.4" fill="#2E241E"/>
  <circle cx="77.5" cy="70" r="6.4" fill="#2E241E"/>
  <circle cx="48" cy="67" r="2.4" fill="#FFFFFF"/>
  <circle cx="75" cy="67" r="2.4" fill="#FFFFFF"/>
  <circle cx="53" cy="72.5" r="1.2" fill="#FFFFFF"/>
  <circle cx="80" cy="72.5" r="1.2" fill="#FFFFFF"/>
  <!-- Rosy cheeks & smiling beak -->
  <ellipse cx="38" cy="83" rx="5.2" ry="3" fill="#FDA4AF"/>
  <ellipse cx="90" cy="83" rx="5.2" ry="3" fill="#FDA4AF"/>
  <polygon points="64,75 56,84 64,87.5 72,84"
           fill="#FBBF24" stroke="#2E241E" stroke-width="2.4" stroke-linejoin="round"/>
</svg>
"""

# Mascot Header Scene: Cute Cartoon Owl with notebook, pencil, stars & warm clouds
MASCOT_HEADER_SVG = """
<svg viewBox="0 0 220 132" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="110" cy="116" rx="74" ry="8" fill="#EBDCCB"/>
  <!-- Soft decorative stars & sparkles -->
  <polygon points="34,30 37,37 44,38 39,43 40,50 34,46 28,50 29,43 24,38 31,37" fill="#FDE047" stroke="#2E241E" stroke-width="1.8" stroke-linejoin="round"/>
  <polygon points="186,24 188,29 193,30 189,34 190,39 186,36 182,39 183,34 179,30 184,29" fill="#FDE047" stroke="#2E241E" stroke-width="1.6" stroke-linejoin="round"/>
  <circle cx="52" cy="78" r="5" fill="#BFDBFE" stroke="#2E241E" stroke-width="1.6"/>
  <circle cx="176" cy="74" r="6" fill="#FBCFE8" stroke="#2E241E" stroke-width="1.6"/>
  <!-- Graduation Cap -->
  <polygon points="110,10 144,22 110,34 76,22" fill="#3B82F6" stroke="#2E241E" stroke-width="2.4" stroke-linejoin="round"/>
  <rect x="92" y="27" width="36" height="9" rx="3" fill="#2563EB" stroke="#2E241E" stroke-width="2"/>
  <line x1="140" y1="23" x2="146" y2="38" stroke="#FBBF24" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="146" cy="40" r="3.2" fill="#FBBF24" stroke="#2E241E" stroke-width="1.6"/>
  <!-- Cute Owl Body -->
  <path d="M72 52 C72 34, 148 34, 148 52 L152 86 C152 106, 134 114, 110 114 C86 114, 68 106, 68 86 Z"
        fill="#FED7AA" stroke="#2E241E" stroke-width="2.6" stroke-linejoin="round"/>
  <!-- Cream Belly -->
  <ellipse cx="110" cy="88" rx="25" ry="20" fill="#FFFBEB" stroke="#2E241E" stroke-width="2"/>
  <!-- Little Wings -->
  <ellipse cx="69" cy="82" rx="10" ry="17" transform="rotate(14 69 82)" fill="#FDBA74" stroke="#2E241E" stroke-width="2.4"/>
  <ellipse cx="151" cy="80" rx="10" ry="17" transform="rotate(-18 151 80)" fill="#FDBA74" stroke="#2E241E" stroke-width="2.4"/>
  <!-- Big Expressive Eyes with Glasses -->
  <circle cx="94" cy="56" r="13" fill="#FFFFFF" stroke="#2E241E" stroke-width="2.5"/>
  <circle cx="126" cy="56" r="13" fill="#FFFFFF" stroke="#2E241E" stroke-width="2.5"/>
  <line x1="107" y1="55" x2="113" y2="55" stroke="#2E241E" stroke-width="2.5"/>
  <circle cx="95" cy="57" r="5.5" fill="#2E241E"/>
  <circle cx="125" cy="57" r="5.5" fill="#2E241E"/>
  <circle cx="93" cy="54.5" r="2" fill="#FFFFFF"/>
  <circle cx="123" cy="54.5" r="2" fill="#FFFFFF"/>
  <!-- Rosy Cheeks & Beak -->
  <ellipse cx="81" cy="65" rx="5" ry="3" fill="#FDA4AF"/>
  <ellipse cx="139" cy="65" rx="5" ry="3" fill="#FDA4AF"/>
  <polygon points="110,60 104,69 116,69" fill="#FBBF24" stroke="#2E241E" stroke-width="2" stroke-linejoin="round"/>
  <!-- Yellow Notebook & Red Pencil -->
  <rect x="86" y="82" width="38" height="26" rx="4" fill="#FEF08A" stroke="#2E241E" stroke-width="2.2"/>
  <line x1="94" y1="90" x2="116" y2="90" stroke="#2E241E" stroke-width="1.8" stroke-linecap="round"/>
  <line x1="94" y1="97" x2="112" y2="97" stroke="#2E241E" stroke-width="1.8" stroke-linecap="round"/>
  <rect x="134" y="68" width="9" height="32" rx="3" transform="rotate(18 138 84)" fill="#F05252" stroke="#2E241E" stroke-width="2"/>
  <polygon points="131,96 138,101 131,106" fill="#FDE68A" stroke="#2E241E" stroke-width="1.8" stroke-linejoin="round"/>
  <!-- Little Feet -->
  <ellipse cx="96" cy="114" rx="8" ry="4" fill="#FBBF24" stroke="#2E241E" stroke-width="2"/>
  <ellipse cx="124" cy="114" rx="8" ry="4" fill="#FBBF24" stroke="#2E241E" stroke-width="2"/>
</svg>
"""

MASCOT_CHEER_SVG = """
<svg viewBox="0 0 110 110" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="55" cy="98" rx="36" ry="5" fill="#EBDCCB"/>
  <polygon points="20,24 22,29 27,30 23,33 24,38 20,35 16,38 17,33 13,30 18,29" fill="#FDE047" stroke="#2E241E" stroke-width="1.6"/>
  <polygon points="90,22 92,27 97,28 93,31 94,36 90,33 86,36 87,31 83,28 88,27" fill="#FDE047" stroke="#2E241E" stroke-width="1.6"/>
  <path d="M30 42 C30 20, 80 20, 80 42 L83 72 C83 90, 70 95, 55 95 C40 95, 27 90, 27 72 Z"
        fill="#FED7AA" stroke="#2E241E" stroke-width="2.4"/>
  <ellipse cx="55" cy="72" rx="18" ry="15" fill="#FFFBEB" stroke="#2E241E" stroke-width="1.8"/>
  <ellipse cx="24" cy="54" rx="8" ry="13" transform="rotate(-35 24 54)" fill="#FDBA74" stroke="#2E241E" stroke-width="2.2"/>
  <ellipse cx="86" cy="54" rx="8" ry="13" transform="rotate(35 86 54)" fill="#FDBA74" stroke="#2E241E" stroke-width="2.2"/>
  <path d="M37 46 Q43 40 49 46" stroke="#2E241E" stroke-width="2.5" stroke-linecap="round" fill="none"/>
  <path d="M61 46 Q67 40 73 46" stroke="#2E241E" stroke-width="2.5" stroke-linecap="round" fill="none"/>
  <ellipse cx="35" cy="53" rx="4.2" ry="2.6" fill="#FDA4AF"/>
  <ellipse cx="75" cy="53" rx="4.2" ry="2.6" fill="#FDA4AF"/>
  <polygon points="55,49 50,57 60,57" fill="#FBBF24" stroke="#2E241E" stroke-width="1.8" stroke-linejoin="round"/>
  <ellipse cx="45" cy="95" rx="6.5" ry="3.5" fill="#FBBF24" stroke="#2E241E" stroke-width="1.8"/>
  <ellipse cx="65" cy="95" rx="6.5" ry="3.5" fill="#FBBF24" stroke="#2E241E" stroke-width="1.8"/>
</svg>
"""

CARTOON_SUBJECT_ICONS: dict[str, str] = {
    "calculator": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <rect x="5" y="3" width="18" height="22" rx="4" fill="#FFFFFF" stroke="#2E241E" stroke-width="2"/>
      <rect x="8" y="6" width="12" height="5" rx="1.5" fill="#BAE6FD" stroke="#2E241E" stroke-width="1.5"/>
      <circle cx="9.5" cy="15" r="1.4" fill="#0284C7"/><circle cx="14" cy="15" r="1.4" fill="#0284C7"/>
      <circle cx="9.5" cy="19.5" r="1.4" fill="#0284C7"/><circle cx="14" cy="19.5" r="1.4" fill="#0284C7"/>
      <rect x="17" y="14" width="3" height="7" rx="1.2" fill="#F05252" stroke="#2E241E" stroke-width="1.2"/>
    </svg>""",
    "atom": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="14" cy="14" rx="10" ry="4.2" transform="rotate(35 14 14)" fill="none" stroke="#7C3AED" stroke-width="2.2"/>
      <ellipse cx="14" cy="14" rx="10" ry="4.2" transform="rotate(-35 14 14)" fill="none" stroke="#2E241E" stroke-width="2"/>
      <circle cx="14" cy="14" r="3.4" fill="#FBBF24" stroke="#2E241E" stroke-width="1.8"/>
      <circle cx="21" cy="9" r="1.8" fill="#F05252" stroke="#2E241E" stroke-width="1.2"/>
    </svg>""",
    "flask": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <path d="M11 4 H17 V10 L22 20 C23 22 21.5 24 19.5 24 H8.5 C6.5 24 5 22 6 20 L11 10 Z"
            fill="#FFFFFF" stroke="#2E241E" stroke-width="2" stroke-linejoin="round"/>
      <path d="M7.5 18 H20.5 L21.4 20.5 C22 22 21 23 19.3 23 H8.7 C7 23 6 22 6.6 20.5 Z" fill="#34D399"/>
      <line x1="9.5" y1="4" x2="18.5" y2="4" stroke="#2E241E" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="12" cy="15" r="1.4" fill="#059669"/><circle cx="16" cy="13.5" r="1.1" fill="#059669"/>
    </svg>""",
    "landmark": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <polygon points="14,4 4,10 24,10" fill="#FBBF24" stroke="#2E241E" stroke-width="2" stroke-linejoin="round"/>
      <rect x="6" y="10" width="16" height="11" fill="#FFFBEB" stroke="#2E241E" stroke-width="1.8"/>
      <line x1="10" y1="10" x2="10" y2="21" stroke="#2E241E" stroke-width="1.8"/>
      <line x1="14" y1="10" x2="14" y2="21" stroke="#2E241E" stroke-width="1.8"/>
      <line x1="18" y1="10" x2="18" y2="21" stroke="#2E241E" stroke-width="1.8"/>
      <rect x="4" y="21" width="20" height="3" rx="1.2" fill="#F59E0B" stroke="#2E241E" stroke-width="1.8"/>
    </svg>""",
    "dna": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <line x1="9" y1="8" x2="19" y2="8" stroke="#F472B6" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="9" y1="14" x2="19" y2="14" stroke="#EC4899" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="9" y1="20" x2="19" y2="20" stroke="#F472B6" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M8 4 C8 10, 20 12, 20 18 C20 21, 18 23, 18 24" fill="none" stroke="#2E241E" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M20 4 C20 10, 8 12, 8 18 C8 21, 10 23, 10 24" fill="none" stroke="#DB2777" stroke-width="2.2" stroke-linecap="round"/>
    </svg>""",
    "terminal": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="5" width="20" height="16" rx="4" fill="#EEF2FF" stroke="#2E241E" stroke-width="2"/>
      <path d="M8 10 L12 13 L8 16" fill="none" stroke="#4F46E5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="14" y1="16" x2="20" y2="16" stroke="#F05252" stroke-width="2.2" stroke-linecap="round"/>
      <rect x="10" y="21" width="8" height="3" rx="1" fill="#818CF8" stroke="#2E241E" stroke-width="1.5"/>
    </svg>""",
    "languages": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="5" width="14" height="12" rx="4" fill="#FFEDD5" stroke="#2E241E" stroke-width="2"/>
      <rect x="11" y="12" width="13" height="11" rx="4" fill="#FFFFFF" stroke="#2E241E" stroke-width="2"/>
      <circle cx="15" cy="17.5" r="1.2" fill="#EA580C"/><circle cx="18" cy="17.5" r="1.2" fill="#EA580C"/>
      <circle cx="21" cy="17.5" r="1.2" fill="#EA580C"/>
      <line x1="8" y1="10" x2="14" y2="10" stroke="#EA580C" stroke-width="2" stroke-linecap="round"/>
    </svg>""",
    "book": """<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      <rect x="6" y="4" width="16" height="20" rx="3" fill="#FFE4E6" stroke="#2E241E" stroke-width="2"/>
      <line x1="10" y1="4" x2="10" y2="24" stroke="#2E241E" stroke-width="1.8"/>
      <rect x="13" y="9" width="6" height="4" rx="1" fill="#FFFFFF" stroke="#2E241E" stroke-width="1.4"/>
    </svg>""",
}

SUBJECT_SCENE_SVGS: dict[str, str] = {
    "calculator": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="16" fill="#EFF8FF" stroke="#BAE6FD" stroke-width="2"/>
      <line x1="34" y1="92" x2="146" y2="92" stroke="#2E241E" stroke-width="2" stroke-linecap="round"/>
      <line x1="48" y1="26" x2="48" y2="102" stroke="#2E241E" stroke-width="2" stroke-linecap="round"/>
      <path d="M 38 84 C 66 24, 98 98, 140 30" fill="none" stroke="#0284C7" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="68" cy="48" r="5" fill="#FBBF24" stroke="#2E241E" stroke-width="2"/>
      <circle cx="104" cy="70" r="5" fill="#F05252" stroke="#2E241E" stroke-width="2"/>
      <polygon points="142,20 144,25 149,26 145,29 146,34 142,31 138,34 139,29 135,26 140,25" fill="#FDE047" stroke="#2E241E" stroke-width="1.4"/>
    </svg>""",
    "atom": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="16" fill="#F3F0FF" stroke="#DDD6FE" stroke-width="2"/>
      <ellipse cx="90" cy="62" rx="52" ry="20" transform="rotate(-24 90 62)" fill="none" stroke="#7C3AED" stroke-width="2.4"/>
      <ellipse cx="90" cy="62" rx="52" ry="20" transform="rotate(36 90 62)" fill="none" stroke="#2E241E" stroke-width="2"/>
      <ellipse cx="90" cy="62" rx="52" ry="20" transform="rotate(90 90 62)" fill="none" stroke="#A78BFA" stroke-width="2"/>
      <circle cx="90" cy="62" r="9" fill="#FBBF24" stroke="#2E241E" stroke-width="2.2"/>
      <circle cx="134" cy="42" r="4.5" fill="#F05252" stroke="#2E241E" stroke-width="1.8"/>
      <circle cx="52" cy="84" r="4.5" fill="#38BDF8" stroke="#2E241E" stroke-width="1.8"/>
    </svg>""",
    "flask": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="16" fill="#ECFDF5" stroke="#A7F3D0" stroke-width="2"/>
      <path d="M76 28 H104 V48 L122 86 C125 93 120 98 112 98 H68 C60 98 55 93 58 86 L76 48 Z"
            fill="#FFFFFF" stroke="#2E241E" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M62 76 H118 L122 86 C124 92 119 96 112 96 H68 C61 96 56 92 58 86 Z" fill="#34D399"/>
      <line x1="72" y1="28" x2="108" y2="28" stroke="#2E241E" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="84" cy="64" r="4" fill="#6EE7B7" stroke="#2E241E" stroke-width="1.6"/>
      <circle cx="98" cy="54" r="5" fill="#FDE047" stroke="#2E241E" stroke-width="1.6"/>
      <circle cx="92" cy="84" r="3.5" fill="#FFFFFF"/>
    </svg>""",
    "landmark": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="16" fill="#FFFBEB" stroke="#FDE68A" stroke-width="2"/>
      <polygon points="90,26 46,48 134,48" fill="#FBBF24" stroke="#2E241E" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="54" y="48" width="72" height="40" fill="#FFFFFF" stroke="#2E241E" stroke-width="2.2"/>
      <line x1="72" y1="48" x2="72" y2="88" stroke="#2E241E" stroke-width="2.2"/>
      <line x1="90" y1="48" x2="90" y2="88" stroke="#2E241E" stroke-width="2.2"/>
      <line x1="108" y1="48" x2="108" y2="88" stroke="#2E241E" stroke-width="2.2"/>
      <rect x="44" y="88" width="92" height="9" rx="3" fill="#F59E0B" stroke="#2E241E" stroke-width="2.2"/>
    </svg>""",
    "dna": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="16" fill="#FDF2F8" stroke="#FBCFE8" stroke-width="2"/>
      <line x1="56" y1="44" x2="56" y2="80" stroke="#F472B6" stroke-width="3" stroke-linecap="round"/>
      <line x1="78" y1="48" x2="78" y2="76" stroke="#DB2777" stroke-width="3" stroke-linecap="round"/>
      <line x1="102" y1="48" x2="102" y2="76" stroke="#F472B6" stroke-width="3" stroke-linecap="round"/>
      <line x1="124" y1="44" x2="124" y2="80" stroke="#DB2777" stroke-width="3" stroke-linecap="round"/>
      <path d="M 38 34 C 68 34, 68 90, 98 90 C 128 90, 128 34, 148 34" fill="none" stroke="#2E241E" stroke-width="3" stroke-linecap="round"/>
      <path d="M 38 90 C 68 90, 68 34, 98 34 C 128 34, 128 90, 148 90" fill="none" stroke="#DB2777" stroke-width="3" stroke-linecap="round"/>
    </svg>""",
    "terminal": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="16" fill="#EEF2FF" stroke="#C7D2FE" stroke-width="2"/>
      <rect x="44" y="28" width="92" height="62" rx="10" fill="#FFFFFF" stroke="#2E241E" stroke-width="2.4"/>
      <rect x="44" y="28" width="92" height="14" rx="8" fill="#818CF8" stroke="#2E241E" stroke-width="2"/>
      <circle cx="55" cy="35" r="2.4" fill="#FDE047"/><circle cx="63" cy="35" r="2.4" fill="#34D399"/>
      <polyline points="62,56 54,63 62,70" fill="none" stroke="#4F46E5" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <polyline points="82,56 90,63 82,70" fill="none" stroke="#4F46E5" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="98" y1="70" x2="118" y2="70" stroke="#F05252" stroke-width="3" stroke-linecap="round"/>
      <rect x="76" y="90" width="28" height="8" rx="3" fill="#A5B4FC" stroke="#2E241E" stroke-width="2"/>
    </svg>""",
    "languages": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="16" fill="#FFF7ED" stroke="#FED7AA" stroke-width="2"/>
      <circle cx="72" cy="62" r="28" fill="#FFFFFF" stroke="#2E241E" stroke-width="2.4"/>
      <ellipse cx="72" cy="62" rx="13" ry="28" fill="none" stroke="#EA580C" stroke-width="2"/>
      <line x1="44" y1="62" x2="100" y2="62" stroke="#EA580C" stroke-width="2"/>
      <rect x="94" y="34" width="52" height="32" rx="10" fill="#FFEDD5" stroke="#2E241E" stroke-width="2.2"/>
      <circle cx="110" cy="50" r="2.5" fill="#EA580C"/><circle cx="120" cy="50" r="2.5" fill="#EA580C"/>
      <circle cx="130" cy="50" r="2.5" fill="#EA580C"/>
    </svg>""",
    "default": """<svg viewBox="0 0 180 124" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="14" width="144" height="96" rx="16" fill="#FFF1F2" stroke="#FECDD3" stroke-width="2"/>
      <rect x="52" y="30" width="76" height="64" rx="10" fill="#FFFFFF" stroke="#2E241E" stroke-width="2.4"/>
      <line x1="68" y1="50" x2="112" y2="50" stroke="#F05252" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="68" y1="64" x2="104" y2="64" stroke="#FBBF24" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="68" y1="78" x2="96" y2="78" stroke="#34D399" stroke-width="2.6" stroke-linecap="round"/>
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


def subject_icon_pixmap(icon_key: str, size: int = 20, color: str = "#2E241E") -> QPixmap:
    _ = color  # Full-color cartoon icons ignore flat monochrome override
    svg = CARTOON_SUBJECT_ICONS.get(icon_key) or CARTOON_SUBJECT_ICONS["book"]
    return render_svg_pixmap(svg, size, size, dpr=2.0)


def subject_geometry_pixmap(
    icon_key: str,
    width: int = 180,
    height: int = 124,
    color: str = "#2E241E",
    opacity: float = 1.0,
) -> QPixmap:
    _ = (color, opacity)
    svg = SUBJECT_SCENE_SVGS.get(icon_key) or SUBJECT_SCENE_SVGS["default"]
    return render_svg_pixmap(svg, width, height, dpr=2.0)


def mascot_header_pixmap(width: int = 210, height: int = 126) -> QPixmap:
    return render_svg_pixmap(MASCOT_HEADER_SVG, width, height, dpr=2.0)


def mascot_cheer_pixmap(size: int = 86) -> QPixmap:
    return render_svg_pixmap(MASCOT_CHEER_SVG, size, size, dpr=2.0)
