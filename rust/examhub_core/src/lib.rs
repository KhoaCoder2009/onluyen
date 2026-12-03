use std::ffi::{CStr, CString};
use std::os::raw::c_char;
use std::ptr;

static VERSION_BYTES: &[u8] = b"examhub_core 1.0.0 (rust)\0";

static LATEX_SYMBOLS: &[(&str, &str)] = &[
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
];

fn lookup_latex_symbol(tok: &str) -> Option<&'static str> {
    for &(k, v) in LATEX_SYMBOLS {
        if k == tok {
            return Some(v);
        }
    }
    None
}

fn replace_latex_symbols(expr: &str) -> String {
    let bytes = expr.as_bytes();
    let n = bytes.len();
    let mut out = String::with_capacity(n);
    let mut i = 0;

    while i < n {
        if bytes[i] == b'\\' {
            let rem = &expr[i..];
            if rem.starts_with(r"\mathbb{") && rem.len() >= 10 {
                let maybe_bb = &rem[..10];
                if let Some(sym) = lookup_latex_symbol(maybe_bb) {
                    out.push_str(sym);
                    i += 10;
                    continue;
                }
            }
            let mut j = i + 1;
            while j < n && bytes[j].is_ascii_alphabetic() {
                j += 1;
            }
            if j > i + 1 {
                let tok = &expr[i..j];
                if let Some(sym) = lookup_latex_symbol(tok) {
                    out.push_str(sym);
                    i = j;
                    continue;
                }
                out.push_str(tok);
                i = j;
                continue;
            }
        }
        if let Some(ch) = expr[i..].chars().next() {
            out.push(ch);
            i += ch.len_utf8();
        } else {
            break;
        }
    }
    out
}

fn strip_trig_log_backslashes(expr: &str) -> String {
    const NAMES: &[&str] = &["log", "ln", "sin", "cos", "tan", "cot", "lim", "max", "min"];
    let bytes = expr.as_bytes();
    let n = bytes.len();
    let mut out = String::with_capacity(n);
    let mut i = 0;

    while i < n {
        if bytes[i] == b'\\' {
            let mut j = i + 1;
            while j < n && bytes[j].is_ascii_alphabetic() {
                j += 1;
            }
            let word = &expr[i + 1..j];
            if NAMES.contains(&word) {
                out.push_str(word);
                i = j;
                continue;
            }
        }
        if let Some(ch) = expr[i..].chars().next() {
            out.push(ch);
            i += ch.len_utf8();
        } else {
            break;
        }
    }
    out
}

fn extract_braced(s: &str, start: usize) -> Option<(&str, usize)> {
    let bytes = s.as_bytes();
    if start >= bytes.len() || bytes[start] != b'{' {
        return None;
    }
    let mut depth = 0usize;
    let mut i = start + 1;
    depth += 1;
    let content_start = i;
    while i < bytes.len() {
        let ch = s[i..].chars().next()?;
        match ch {
            '{' => depth += 1,
            '}' => {
                depth -= 1;
                if depth == 0 {
                    return Some((&s[content_start..i], i + 1));
                }
            }
            _ => {}
        }
        i += ch.len_utf8();
    }
    None
}

fn skip_spaces(s: &str, mut idx: usize) -> usize {
    let bytes = s.as_bytes();
    while idx < bytes.len() {
        if let Some(ch) = s[idx..].chars().next() {
            if ch.is_whitespace() {
                idx += ch.len_utf8();
                continue;
            }
        }
        break;
    }
    idx
}

fn replace_command_2args<F>(text: &str, cmd: &str, fmt: F) -> String
where
    F: Fn(&str, &str) -> String,
{
    let mut out = String::with_capacity(text.len());
    let mut idx = 0usize;
    let bytes = text.as_bytes();
    let n = bytes.len();

    while idx < n {
        if let Some(rel) = text[idx..].find(cmd) {
            let pos = idx + rel;
            let after_cmd = pos + cmd.len();
            if after_cmd < n && bytes[after_cmd].is_ascii_alphabetic() {
                out.push_str(&text[idx..after_cmd]);
                idx = after_cmd;
                continue;
            }
            let cur1 = skip_spaces(text, after_cmd);
            let Some((arg1, next1)) = extract_braced(text, cur1) else {
                out.push_str(&text[idx..after_cmd]);
                idx = after_cmd;
                continue;
            };
            let cur2 = skip_spaces(text, next1);
            let Some((arg2, next2)) = extract_braced(text, cur2) else {
                out.push_str(&text[idx..after_cmd]);
                idx = after_cmd;
                continue;
            };
            out.push_str(&text[idx..pos]);
            out.push_str(&fmt(arg1, arg2));
            idx = next2;
        } else {
            out.push_str(&text[idx..]);
            break;
        }
    }
    out
}

fn replace_command_1arg<F>(text: &str, cmd: &str, fmt: F) -> String
where
    F: Fn(&str) -> String,
{
    let mut out = String::with_capacity(text.len());
    let mut idx = 0usize;
    let bytes = text.as_bytes();
    let n = bytes.len();

    while idx < n {
        if let Some(rel) = text[idx..].find(cmd) {
            let pos = idx + rel;
            let after_cmd = pos + cmd.len();
            if after_cmd < n && bytes[after_cmd].is_ascii_alphabetic() {
                out.push_str(&text[idx..after_cmd]);
                idx = after_cmd;
                continue;
            }
            let cur = skip_spaces(text, after_cmd);
            let Some((arg1, next1)) = extract_braced(text, cur) else {
                out.push_str(&text[idx..after_cmd]);
                idx = after_cmd;
                continue;
            };
            out.push_str(&text[idx..pos]);
            out.push_str(&fmt(arg1));
            idx = next1;
        } else {
            out.push_str(&text[idx..]);
            break;
        }
    }
    out
}

fn escape_html_no_quote(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for ch in text.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            _ => out.push(ch),
        }
    }
    out
}

fn replace_single_script(text: &str, marker: u8, tag: &str) -> String {
    let bytes = text.as_bytes();
    let n = bytes.len();
    let mut out = String::with_capacity(n + 16);
    let mut i = 0;

    while i < n {
        if bytes[i] == marker && i + 1 < n {
            let next = bytes[i + 1];
            if next.is_ascii_alphanumeric() || next == b'+' || next == b'-' {
                out.push('<');
                out.push_str(tag);
                out.push('>');
                out.push(next as char);
                out.push_str("</");
                out.push_str(tag);
                out.push('>');
                i += 2;
                continue;
            }
        }
        if let Some(ch) = text[i..].chars().next() {
            out.push(ch);
            i += ch.len_utf8();
        } else {
            break;
        }
    }
    out
}

fn preprocess_common_latex(expr: &str) -> String {
    let mut s = expr.replace(r"\{", "{").replace(r"\}", "}");
    s = s.replace(r"\left(", "(").replace(r"\right)", ")");
    s = s.replace(r"\left[", "[").replace(r"\right]", "]");
    s = s
        .replace(r"\left.", "")
        .replace(r"\right|", "|")
        .replace(r"\right.", "");
    s = s.replace(r"\,", " ").replace(r"\;", " ").replace(r"\!", "");
    strip_trig_log_backslashes(&s)
}

fn render_math_expr(raw_expr: &str) -> String {
    let mut expr = preprocess_common_latex(raw_expr.trim());
    expr = expr.replace(r"\text{", "{").replace(r"\mathrm{", "{");
    expr = replace_latex_symbols(&expr);
    expr = escape_html_no_quote(&expr);

    for _ in 0..3 {
        let prev = expr.clone();
        let frac_fmt = |a: &str, b: &str| {
            if a.chars().count() > 3 || b.chars().count() > 3 {
                format!("({a})/({b})")
            } else {
                format!("<sup>{a}</sup>\u{2044}<sub>{b}</sub>")
            }
        };
        expr = replace_command_2args(&expr, r"\frac", frac_fmt);
        expr = replace_command_2args(&expr, r"\dfrac", frac_fmt);
        expr = replace_command_1arg(&expr, r"\sqrt", |inner| format!("√({inner})"));
        expr = replace_command_1arg(&expr, r"\vec", |inner| format!("{inner}\u{20D7}"));
        expr = replace_command_1arg(&expr, r"\overline", |inner| {
            format!("<span style='text-decoration:overline'>{inner}</span>")
        });
        if expr == prev {
            break;
        }
    }

    for _ in 0..2 {
        expr = replace_command_1arg(&expr, "^", |s| format!("<sup>{s}</sup>"));
        expr = replace_command_1arg(&expr, "_", |s| format!("<sub>{s}</sub>"));
    }

    expr = replace_single_script(&expr, b'^', "sup");
    expr = replace_single_script(&expr, b'_', "sub");
    expr = expr.replace(['{', '}'], "");

    format!(
        "<span style='font-family:Cambria Math, Georgia, serif; font-style:italic;'>{expr}</span>"
    )
}

fn push_plain_escaped_lines(out: &mut String, chunk: &str) {
    let escaped = escape_html_no_quote(chunk);
    for (idx, line) in escaped.split('\n').enumerate() {
        if idx > 0 {
            out.push_str("<br/>");
        }
        out.push_str(line);
    }
}

fn find_inline_dollar_end(bytes: &[u8], start: usize) -> Option<usize> {
    if start >= bytes.len() || bytes[start] == b'$' || bytes[start] == b'\n' {
        return None;
    }
    let mut k = start;
    while k < bytes.len() {
        if bytes[k] == b'\n' {
            return None;
        }
        if bytes[k] == b'$' {
            return Some(k);
        }
        k += 1;
    }
    None
}

fn substitute_math_tokens(text: &str) -> String {
    let bytes = text.as_bytes();
    let n = bytes.len();
    let mut out = String::with_capacity(n + 32);
    let mut last = 0usize;
    let mut i = 0usize;

    while i < n {
        if bytes[i] == b'$' {
            if i + 1 < n && bytes[i + 1] == b'$' {
                // Display math $$...$$ (must contain >= 1 char)
                if i + 3 < n {
                    if let Some(rel_end) = text[i + 3..].find("$$") {
                        let end = i + 3 + rel_end;
                        push_plain_escaped_lines(&mut out, &text[last..i]);
                        let inner = &text[i + 2..end];
                        out.push_str(
                            "<div style='margin:6px 0; padding:9px 12px; background:#FFF9EE; \
                             border:1.5px solid #E8DBC9; border-radius:10px; text-align:center; \
                             font-size:15px; color:#2E241E;'>",
                        );
                        out.push_str(&render_math_expr(inner));
                        out.push_str("</div>");
                        i = end + 2;
                        last = i;
                        continue;
                    }
                }
            } else if let Some(end) = find_inline_dollar_end(bytes, i + 1) {
                push_plain_escaped_lines(&mut out, &text[last..i]);
                let inner = &text[i + 1..end];
                out.push_str(&render_math_expr(inner));
                i = end + 1;
                last = i;
                continue;
            }
        }
        if let Some(ch) = text[i..].chars().next() {
            i += ch.len_utf8();
        } else {
            break;
        }
    }

    push_plain_escaped_lines(&mut out, &text[last..]);
    out
}

fn replace_blank_placeholders(text: &str) -> String {
    let bytes = text.as_bytes();
    let n = bytes.len();
    let mut out = String::with_capacity(n);
    let mut i = 0;

    while i < n {
        if bytes[i] == b'{' && i + 1 < n && bytes[i + 1] == b'{' {
            let mut j = i + 2;
            let mut valid = false;
            while j < n {
                if let Some(ch) = text[j..].chars().next() {
                    if ch.is_alphanumeric() || ch == '_' {
                        valid = true;
                        j += ch.len_utf8();
                        continue;
                    }
                }
                break;
            }
            if valid && j + 1 < n && bytes[j] == b'}' && bytes[j + 1] == b'}' {
                let id = &text[i + 2..j];
                out.push_str(
                    "<span style='padding:1px 6px; border:1.5px dashed #B59F87; border-radius:6px; \
                     background:#FFF9EE; font-family:Consolas,monospace; font-size:12px; color:#2E241E;'>[Ô ",
                );
                out.push_str(id);
                out.push_str("]</span>");
                i = j + 2;
                continue;
            }
        }
        if let Some(ch) = text[i..].chars().next() {
            out.push(ch);
            i += ch.len_utf8();
        } else {
            break;
        }
    }
    out
}

pub fn format_unicode_math(text: &str) -> String {
    if text.is_empty() {
        return String::new();
    }
    let s = text.replace("$$", "").replace('$', "");
    let mut s = preprocess_common_latex(&s);
    s = replace_latex_symbols(&s);
    s = replace_command_2args(&s, r"\frac", |a, b| format!("({a})/({b})"));
    s = replace_command_2args(&s, r"\dfrac", |a, b| format!("({a})/({b})"));
    s = replace_command_1arg(&s, r"\sqrt", |inner| format!("√({inner})"));
    s.replace(['{', '}'], "")
}

pub fn format_plain_math(text: &str) -> String {
    if text.is_empty() {
        return String::new();
    }
    let rendered = substitute_math_tokens(text);
    replace_blank_placeholders(&rendered)
}

pub fn format_rich_html(content: &str, code_lang: Option<&str>, code_body: Option<&str>) -> String {
    let body = format_plain_math(content);
    let mut code_html = String::new();
    if let Some(code_str) = code_body {
        if !code_str.is_empty() {
            let lang = code_lang
                .filter(|l| !l.is_empty())
                .unwrap_or("code")
                .to_uppercase();
            let lang_esc = escape_html_no_quote(&lang);
            let code_esc = escape_html_no_quote(code_str);
            code_html = format!(
                "<div style='margin-top:10px; border:1.5px solid #E8DBC9; border-radius:10px; \
                 background:#FFF9EE; overflow:hidden;'>\
                 <div style='padding:4px 10px; background:#FFF3DB; border-bottom:1.5px solid #E8DBC9; \
                 font-family:Segoe UI, sans-serif; font-size:11px; font-weight:700; color:#5E4F44;'>\
                 {lang_esc}</div>\
                 <pre style='margin:0; padding:10px 12px; font-family:Consolas, Courier New, monospace; \
                 font-size:12.5px; color:#2E241E; white-space:pre-wrap;'>\
                 {code_esc}</pre></div>"
            );
        }
    }
    format!(
        "<div style='font-family:Segoe UI, sans-serif; font-size:14.5px; \
         line-height:1.6; color:#2E241E;'>{body}{code_html}</div>"
    )
}

#[inline]
fn fold_vi_char(ch: char) -> char {
    match ch {
        'à' | 'á' | 'ả' | 'ã' | 'ạ' | 'ă' | 'ằ' | 'ắ' | 'ẳ' | 'ẵ' | 'ặ' | 'â' | 'ầ' | 'ấ' | 'ẩ'
        | 'ẫ' | 'ậ' | 'À' | 'Á' | 'Ả' | 'Ã' | 'Ạ' | 'Ă' | 'Ằ' | 'Ắ' | 'Ẳ' | 'Ẵ' | 'Ặ' | 'Â'
        | 'Ầ' | 'Ấ' | 'Ẩ' | 'Ẫ' | 'Ậ' => 'a',
        'è' | 'é' | 'ẻ' | 'ẽ' | 'ẹ' | 'ê' | 'ề' | 'ế' | 'ể' | 'ễ' | 'ệ' | 'È' | 'É' | 'Ẻ' | 'Ẽ'
        | 'Ẹ' | 'Ê' | 'Ề' | 'Ế' | 'Ể' | 'Ễ' | 'Ệ' => 'e',
        'ì' | 'í' | 'ỉ' | 'ĩ' | 'ị' | 'Ì' | 'Í' | 'Ỉ' | 'Ĩ' | 'Ị' => 'i',
        'ò' | 'ó' | 'ỏ' | 'õ' | 'ọ' | 'ô' | 'ồ' | 'ố' | 'ổ' | 'ỗ' | 'ộ' | 'ơ' | 'ờ' | 'ớ' | 'ở'
        | 'ỡ' | 'ợ' | 'Ò' | 'Ó' | 'Ỏ' | 'Õ' | 'Ọ' | 'Ô' | 'Ồ' | 'Ố' | 'Ổ' | 'Ỗ' | 'Ộ' | 'Ơ'
        | 'Ờ' | 'Ớ' | 'Ở' | 'Ỡ' | 'Ợ' => 'o',
        'ù' | 'ú' | 'ủ' | 'ũ' | 'ụ' | 'ư' | 'ừ' | 'ứ' | 'ử' | 'ữ' | 'ự' | 'Ù' | 'Ú' | 'Ủ' | 'Ũ'
        | 'Ụ' | 'Ư' | 'Ừ' | 'Ứ' | 'Ử' | 'Ữ' | 'Ự' => 'u',
        'ỳ' | 'ý' | 'ỷ' | 'ỹ' | 'ỵ' | 'Ỳ' | 'Ý' | 'Ỷ' | 'Ỹ' | 'Ỵ' => 'y',
        'đ' | 'Đ' => 'd',
        _ if ch.is_ascii() => ch.to_ascii_lowercase(),
        _ => ch.to_lowercase().next().unwrap_or(ch),
    }
}

fn fold_vi_string(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for ch in s.chars() {
        out.push(fold_vi_char(ch));
    }
    out
}

pub fn match_vietnamese(haystack: &str, needle: &str) -> bool {
    let trimmed = needle.trim();
    if trimmed.is_empty() {
        return true;
    }
    let folded_needle = fold_vi_string(trimmed);
    let folded_hay = fold_vi_string(haystack);
    folded_hay.contains(&folded_needle)
}

fn alloc_c_string(s: String) -> *mut c_char {
    let sanitized = if s.as_bytes().contains(&0) {
        s.replace('\0', "")
    } else {
        s
    };
    match CString::new(sanitized) {
        Ok(cs) => cs.into_raw(),
        Err(_) => ptr::null_mut(),
    }
}

/// # Safety
/// Returns a static NUL-terminated ASCII version string; caller must not free it.
#[no_mangle]
pub unsafe extern "C" fn eh_version() -> *const c_char {
    VERSION_BYTES.as_ptr() as *const c_char
}

/// # Safety
/// `content` may be null or a valid NUL-terminated UTF-8 string. `lang` and `code` are optional.
/// Non-null returned pointers must be freed by calling `eh_free_string`.
#[no_mangle]
pub unsafe extern "C" fn eh_format_rich_html(
    content: *const c_char,
    lang: *const c_char,
    code: *const c_char,
) -> *mut c_char {
    // SAFETY: Caller guarantees valid NUL-terminated strings when pointers are non-null.
    let content_str = if content.is_null() {
        ""
    } else {
        match CStr::from_ptr(content).to_str() {
            Ok(s) => s,
            Err(_) => return ptr::null_mut(),
        }
    };
    let lang_str = if lang.is_null() {
        None
    } else {
        CStr::from_ptr(lang).to_str().ok()
    };
    let code_str = if code.is_null() {
        None
    } else {
        CStr::from_ptr(code).to_str().ok()
    };

    alloc_c_string(format_rich_html(content_str, lang_str, code_str))
}

/// # Safety
/// `text` may be null or a valid NUL-terminated UTF-8 string.
/// Non-null returned pointers must be freed by calling `eh_free_string`.
#[no_mangle]
pub unsafe extern "C" fn eh_format_plain_math(text: *const c_char) -> *mut c_char {
    // SAFETY: Caller guarantees valid NUL-terminated string when `text` is non-null.
    let s = if text.is_null() {
        ""
    } else {
        match CStr::from_ptr(text).to_str() {
            Ok(v) => v,
            Err(_) => return ptr::null_mut(),
        }
    };
    alloc_c_string(format_plain_math(s))
}

/// # Safety
/// `text` may be null or a valid NUL-terminated UTF-8 string.
/// Non-null returned pointers must be freed by calling `eh_free_string`.
#[no_mangle]
pub unsafe extern "C" fn eh_format_unicode_math(text: *const c_char) -> *mut c_char {
    // SAFETY: Caller guarantees valid NUL-terminated string when `text` is non-null.
    let s = if text.is_null() {
        ""
    } else {
        match CStr::from_ptr(text).to_str() {
            Ok(v) => v,
            Err(_) => return ptr::null_mut(),
        }
    };
    alloc_c_string(format_unicode_math(s))
}

/// # Safety
/// `haystack` and `needle` may be null or valid NUL-terminated UTF-8 strings.
#[no_mangle]
pub unsafe extern "C" fn eh_match_vi(haystack: *const c_char, needle: *const c_char) -> i32 {
    // SAFETY: Caller guarantees valid NUL-terminated strings when pointers are non-null.
    let hay = if haystack.is_null() {
        ""
    } else {
        match CStr::from_ptr(haystack).to_str() {
            Ok(v) => v,
            Err(_) => return 0,
        }
    };
    let nd = if needle.is_null() {
        ""
    } else {
        match CStr::from_ptr(needle).to_str() {
            Ok(v) => v,
            Err(_) => return 0,
        }
    };
    if match_vietnamese(hay, nd) {
        1
    } else {
        0
    }
}

/// # Safety
/// `ptr` must be null or a pointer previously returned by `eh_format_*` in this library.
#[no_mangle]
pub unsafe extern "C" fn eh_free_string(ptr: *mut c_char) {
    if !ptr.is_null() {
        // SAFETY: Pointer was allocated with CString::into_raw in this library and freed once.
        drop(CString::from_raw(ptr));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn renders_integral_and_in_distinctly() {
        let out = format_rich_html(r"$\int_0^2 (2x+1)\,dx$ với $x \in \mathbb{R}$", None, None);
        assert!(out.contains("∫<sub>0</sub><sup>2</sup>"));
        assert!(!out.contains("∈t"));
        assert!(out.contains("∈ ℝ"));
    }

    #[test]
    fn renders_short_and_long_fractions() {
        let short_f = format_plain_math(r"$\frac{1}{2}$");
        assert!(short_f.contains("<sup>1</sup>\u{2044}<sub>2</sub>"));
        let long_f = format_plain_math(r"$\frac{2x-1}{x+1}$");
        assert!(long_f.contains("(2x-1)/(x+1)"));
    }

    #[test]
    fn escapes_html_and_renders_code_block() {
        let out = format_rich_html(
            "Nếu $a < b & b > 0$ điền {{1}}",
            Some("python"),
            Some("print(1<2)"),
        );
        assert!(out.contains("&lt;"));
        assert!(out.contains("&amp;"));
        assert!(out.contains("[Ô 1]"));
        assert!(out.contains("PYTHON"));
        assert!(out.contains("print(1&lt;2)"));
    }

    #[test]
    fn vietnamese_search_folds_diacritics() {
        assert!(match_vietnamese("Toán học", "toan"));
        assert!(match_vietnamese("Đề thi Giải tích 12", "de thi giai tich"));
        assert!(match_vietnamese("Hóa học", "hoa hoc"));
        assert!(!match_vietnamese("Vật lí", "hoa"));
    }

    #[test]
    fn ffi_handles_null_pointers_safely() {
        // SAFETY: Passing null pointers explicitly exercises safe null checks.
        unsafe {
            let ver = CStr::from_ptr(eh_version()).to_str().unwrap_or("");
            assert!(ver.contains("examhub_core"));
            let ptr_html = eh_format_rich_html(ptr::null(), ptr::null(), ptr::null());
            assert!(!ptr_html.is_null());
            eh_free_string(ptr_html);
            eh_free_string(ptr::null_mut());
            assert_eq!(eh_match_vi(ptr::null(), ptr::null()), 1);
        }
    }
}
