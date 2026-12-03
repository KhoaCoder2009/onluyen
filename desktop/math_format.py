from __future__ import annotations

import html
import re
import unicodedata
from typing import Any

from desktop import rust_bridge

_GREEK_AND_SYMBOLS: list[tuple[str, str]] = [
    (r"\Leftrightarrow", "⇔"),
    (r"\Longleftrightarrow", "⟺"),
    (r"\Rightarrow", "⇒"),
    (r"\rightarrow", "→"),
    (r"\to", "→"),
    (r"\leftarrow", "←"),
    (r"\infty", "∞"),
    (r"\partial", "∂"),
    (r"\nabla", "∇"),
    (r"\forall", "∀"),
    (r"\exists", "∃"),
    (r"\notin", "∉"),
    (r"\subseteq", "⊆"),
    (r"\subset", "⊂"),
    (r"\cup", "∪"),
    (r"\cap", "∩"),
    (r"\emptyset", "∅"),
    (r"\in", "∈"),
    (r"\leq", "≤"),
    (r"\le", "≤"),
    (r"\geq", "≥"),
    (r"\ge", "≥"),
    (r"\neq", "≠"),
    (r"\ne", "≠"),
    (r"\approx", "≈"),
    (r"\equiv", "≡"),
    (r"\pm", "±"),
    (r"\mp", "∓"),
    (r"\times", "×"),
    (r"\cdot", "·"),
    (r"\div", "÷"),
    (r"\int", "∫"),
    (r"\sum", "∑"),
    (r"\prod", "∏"),
    (r"\alpha", "α"),
    (r"\beta", "β"),
    (r"\gamma", "γ"),
    (r"\delta", "δ"),
    (r"\Delta", "Δ"),
    (r"\varepsilon", "ε"),
    (r"\epsilon", "ε"),
    (r"\theta", "θ"),
    (r"\lambda", "λ"),
    (r"\mu", "μ"),
    (r"\pi", "π"),
    (r"\rho", "ρ"),
    (r"\sigma", "σ"),
    (r"\phi", "φ"),
    (r"\varphi", "φ"),
    (r"\omega", "ω"),
    (r"\Omega", "Ω"),
    (r"\degree", "°"),
    (r"\circ", "°"),
    (r"\angle", "∠"),
    (r"\perp", "⊥"),
    (r"\parallel", "∥"),
    (r"\mathbb{R}", "ℝ"),
    (r"\mathbb{N}", "ℕ"),
    (r"\mathbb{Z}", "ℤ"),
    (r"\mathbb{Q}", "ℚ"),
    (r"\mathbb{C}", "ℂ"),
]


_LATEX_SYMBOL_MAP: dict[str, str] = dict(_GREEK_AND_SYMBOLS)
_LATEX_TOKEN_RE = re.compile(r"\\mathbb\{[RNZQC]\}|\\[A-Za-z]+")


def _replace_latex_symbols(expr: str) -> str:
    return _LATEX_TOKEN_RE.sub(lambda m: _LATEX_SYMBOL_MAP.get(m.group(0), m.group(0)), expr)


def _extract_braced(s: str, start: int) -> tuple[str, int] | None:
    """Parse `{...}` starting at `start`; returns `(inner, next_index)`."""
    if start >= len(s) or s[start] != "{":
        return None
    depth = 0
    i = start
    buf: list[str] = []
    while i < len(s):
        ch = s[i]
        if ch == "{":
            if depth > 0:
                buf.append(ch)
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return ("".join(buf), i + 1)
            buf.append(ch)
        else:
            buf.append(ch)
        i += 1
    return None


def _replace_command_2args(text: str, cmd: str, fmt) -> str:
    out: list[str] = []
    idx = 0
    n = len(text)
    while idx < n:
        pos = text.find(cmd, idx)
        if pos == -1:
            out.append(text[idx:])
            break
        # Ensure command boundary is not inside a longer identifier
        after_cmd = pos + len(cmd)
        if after_cmd < n and text[after_cmd].isalpha():
            out.append(text[idx : after_cmd])
            idx = after_cmd
            continue
        cur = after_cmd
        while cur < n and text[cur].isspace():
            cur += 1
        arg1 = _extract_braced(text, cur)
        if not arg1:
            out.append(text[idx : after_cmd])
            idx = after_cmd
            continue
        cur2 = arg1[1]
        while cur2 < n and text[cur2].isspace():
            cur2 += 1
        arg2 = _extract_braced(text, cur2)
        if not arg2:
            out.append(text[idx : after_cmd])
            idx = after_cmd
            continue
        out.append(text[idx:pos])
        out.append(fmt(arg1[0], arg2[0]))
        idx = arg2[1]
    return "".join(out)


def _replace_command_1arg(text: str, cmd: str, fmt) -> str:
    out: list[str] = []
    idx = 0
    n = len(text)
    while idx < n:
        pos = text.find(cmd, idx)
        if pos == -1:
            out.append(text[idx:])
            break
        after_cmd = pos + len(cmd)
        if after_cmd < n and text[after_cmd].isalpha():
            out.append(text[idx : after_cmd])
            idx = after_cmd
            continue
        cur = after_cmd
        while cur < n and text[cur].isspace():
            cur += 1
        arg1 = _extract_braced(text, cur)
        if not arg1:
            out.append(text[idx : after_cmd])
            idx = after_cmd
            continue
        out.append(text[idx:pos])
        out.append(fmt(arg1[0]))
        idx = arg1[1]
    return "".join(out)


def _render_math_expr(raw_expr: str) -> str:
    expr = raw_expr.strip()
    expr = expr.replace(r"\{", "{").replace(r"\}", "}")
    expr = expr.replace(r"\left(", "(").replace(r"\right)", ")")
    expr = expr.replace(r"\left[", "[").replace(r"\right]", "]")
    expr = expr.replace(r"\left.", "").replace(r"\right|", "|").replace(r"\right.", "")
    expr = expr.replace(r"\,", " ").replace(r"\;", " ").replace(r"\!", "")
    expr = re.sub(r"\\(log|ln|sin|cos|tan|cot|lim|max|min)(?![A-Za-z])", r"\1", expr)
    expr = expr.replace(r"\text{", "{").replace(r"\mathrm{", "{")

    expr = _replace_latex_symbols(expr)

    # Escape HTML safely BEFORE emitting structural HTML tags
    expr = html.escape(expr, quote=False)

    # Nested \frac{a}{b} (up to 3 passes covers nested fractions cleanly)
    for _ in range(3):
        prev = expr
        expr = _replace_command_2args(
            expr,
            r"\frac",
            lambda a, b: f"({a})/({b})" if len(a) > 3 or len(b) > 3 else f"<sup>{a}</sup>⁄<sub>{b}</sub>",
        )
        expr = _replace_command_2args(
            expr,
            r"\dfrac",
            lambda a, b: f"({a})/({b})" if len(a) > 3 or len(b) > 3 else f"<sup>{a}</sup>⁄<sub>{b}</sub>",
        )
        expr = _replace_command_1arg(expr, r"\sqrt", lambda inner: f"√({inner})")
        expr = _replace_command_1arg(expr, r"\vec", lambda inner: f"{inner}⃗")
        expr = _replace_command_1arg(expr, r"\overline", lambda inner: f"<span style='text-decoration:overline'>{inner}</span>")
        if expr == prev:
            break

    # Braced & single-char superscripts / subscripts
    for _ in range(2):
        expr = _replace_command_1arg(expr, "^", lambda s: f"<sup>{s}</sup>")
        expr = _replace_command_1arg(expr, "_", lambda s: f"<sub>{s}</sub>")

    expr = re.sub(r"\^([A-Za-z0-9+\-])", r"<sup>\1</sup>", expr)
    expr = re.sub(r"_([A-Za-z0-9+\-])", r"<sub>\1</sub>", expr)

    # Clean leftover single braces wrapped around text{...}
    expr = expr.replace("{", "").replace("}", "")
    return f"<span style='font-family:Cambria Math, Georgia, serif; font-style:italic;'>{expr}</span>"


def _substitute_math_tokens(text: str) -> str:
    """Escape raw text and convert $$...$$ and $...$ math expressions into styled HTML."""
    pattern = re.compile(r"(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)")
    parts: list[str] = []
    last = 0
    for m in pattern.finditer(text):
        plain_chunk = html.escape(text[last : m.start()], quote=False)
        parts.append(plain_chunk.replace("\n", "<br/>"))
        token = m.group(0)
        if token.startswith("$$"):
            inner = token[2:-2]
            parts.append(
                "<div style='margin:6px 0; padding:9px 12px; background:#FFF9EE; "
                "border:1.5px solid #E8DBC9; border-radius:10px; text-align:center; font-size:15px; color:#2E241E;'>"
                f"{_render_math_expr(inner)}"
                "</div>"
            )
        else:
            inner = token[1:-1]
            parts.append(_render_math_expr(inner))
        last = m.end()
    parts.append(html.escape(text[last:], quote=False).replace("\n", "<br/>"))
    return "".join(parts)


def _py_format_unicode_math(text: str) -> str:
    """Plain Unicode rendering of common LaTeX for native widgets without HTML support (e.g. QComboBox)."""
    if not text:
        return ""
    s = str(text)
    s = s.replace("$$", "").replace("$", "")
    s = s.replace(r"\{", "{").replace(r"\}", "}")
    s = s.replace(r"\left(", "(").replace(r"\right)", ")")
    s = s.replace(r"\left[", "[").replace(r"\right]", "]")
    s = s.replace(r"\,", " ").replace(r"\;", " ").replace(r"\!", "")
    s = re.sub(r"\\(log|ln|sin|cos|tan|cot|lim|max|min)(?![A-Za-z])", r"\1", s)
    s = _replace_latex_symbols(s)
    s = _replace_command_2args(s, r"\frac", lambda a, b: f"({a})/({b})")
    s = _replace_command_2args(s, r"\dfrac", lambda a, b: f"({a})/({b})")
    s = _replace_command_1arg(s, r"\sqrt", lambda inner: f"√({inner})")
    s = s.replace("{", "").replace("}", "")
    return s


def _py_format_plain_math(text: str) -> str:
    """Compact inline HTML formatting suitable for choice buttons and review summaries."""
    if not text:
        return ""
    # Highlight blank tokens like {{1}} cleanly
    rendered = _substitute_math_tokens(str(text))
    rendered = re.sub(
        r"\{\{(\w+)\}\}",
        r"<span style='padding:1px 6px; border:1.5px dashed #B59F87; border-radius:6px; background:#FFF9EE; font-family:Consolas,monospace; font-size:12px; color:#2E241E;'>[Ô \1]</span>",
        rendered,
    )
    return rendered


def _py_format_rich_html(content: str, code_snippet: dict[str, Any] | None = None) -> str:
    """Full question stem HTML with clean math typography + optional syntax-styled code block."""
    body = _py_format_plain_math(content or "")
    code_html = ""
    if code_snippet and isinstance(code_snippet, dict) and code_snippet.get("code"):
        lang = html.escape(str(code_snippet.get("language") or "code").upper(), quote=False)
        code_body = html.escape(str(code_snippet.get("code")), quote=False)
        code_html = (
            "<div style='margin-top:10px; border:1.5px solid #E8DBC9; border-radius:10px; "
            "background:#FFF9EE; overflow:hidden;'>"
            "<div style='padding:4px 10px; background:#FFF3DB; border-bottom:1.5px solid #E8DBC9; "
            "font-family:Segoe UI, sans-serif; font-size:11px; font-weight:700; color:#5E4F44;'>"
            f"{lang}</div>"
            "<pre style='margin:0; padding:10px 12px; font-family:Consolas, Courier New, monospace; "
            "font-size:12.5px; color:#2E241E; white-space:pre-wrap;'>"
            f"{code_body}</pre></div>"
        )
    return (
        "<div style='font-family:Segoe UI, sans-serif; font-size:14.5px; "
        "line-height:1.6; color:#2E241E;'>"
        f"{body}{code_html}</div>"
    )


def _fold_vi_py(s: str) -> str:
    s = s.replace("đ", "d").replace("Đ", "d")
    decomposed = unicodedata.normalize("NFD", s)
    return "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn").lower()


def _py_match_vi(haystack: str, needle: str) -> bool:
    q = (needle or "").strip()
    if not q:
        return True
    return _fold_vi_py(q) in _fold_vi_py(haystack or "")


def format_unicode_math(text: str) -> str:
    if rust_bridge.RUST_ENABLED:
        return rust_bridge.rust_format_unicode_math(text)
    return _py_format_unicode_math(text)


def format_plain_math(text: str) -> str:
    if rust_bridge.RUST_ENABLED:
        return rust_bridge.rust_format_plain_math(text)
    return _py_format_plain_math(text)


def format_rich_html(content: str, code_snippet: dict[str, Any] | None = None) -> str:
    if rust_bridge.RUST_ENABLED:
        return rust_bridge.rust_format_rich_html(content, code_snippet)
    return _py_format_rich_html(content, code_snippet)


def match_vi(haystack: str, needle: str) -> bool:
    if rust_bridge.RUST_ENABLED:
        return rust_bridge.rust_match_vi(haystack, needle)
    return _py_match_vi(haystack, needle)
