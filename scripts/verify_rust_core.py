from __future__ import annotations

import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from desktop import math_format, rust_bridge  # noqa: E402


TEST_CASES: list[tuple[str, dict | None]] = [
    ("", None),
    ("Câu hỏi văn bản thuần túy không công thức.", None),
    (r"Cho hàm số $y = x^3 - 3x + 2$ trên đoạn $[0; 2]$.", None),
    (r"Tính tích phân $I = \int_0^2 (2x + 1)\,dx$.", None),
    (r"Cho hàm số $f(x) = \frac{2x - 1}{x + 1}$ với $x \in \mathbb{R} \setminus \{-1\}$.", None),
    (r"Phân số ngắn $\frac{1}{2} + \frac{a}{b}$ và phân số dài $\dfrac{3x^2 - 1}{2x + 5}$.", None),
    (r"$\sqrt{x^2 + 1} \ge 1 \Leftrightarrow x^2 \ge 0$ và $\alpha + \beta = \pi$.", None),
    (r"Phương trình $\log_2(8a) = 3 + \log_2 a$ với $a > 0 & a \neq 1$.", None),
    (r"$$\sum_{k=1}^{n} k = \frac{n(n+1)}{2}$$", None),
    (r"Đẳng thức $\left(\frac{a+b}{2}\right)^2 \leq \frac{a^2+b^2}{2}$ và $\vec{AB} \perp \vec{CD}$.", None),
    (r"Giá trị $\overline{z} = 3 - 4i$, $\Delta = b^2 - 4ac$, $\omega = 2\pi f$.", None),
    (r"Hằng số $\varepsilon = 8.85 \times 10^{-12}$, góc $\theta = 30\degree$, $\Omega = 100$.", None),
    (r"Nếu $a < b & b > 0$ điền {{1}} và {{blank_2}} vào chỗ trống.", None),
    (r"Dòng 1: $\sin^2 x + \cos^2 x = 1$" + "\n" + r"Dòng 2: $\lim_{x \to +\infty} \frac{1}{x} = 0$.", None),
    (r"Tính giá trị biểu thức sau:", {"language": "python", "code": "def f(x):\n    return x < 10 and x > 0"}),
    (r"Code C++ với $\mathcal{O}(n \log n)$:", {"language": "cpp", "code": "for (int i = 0; i < n; ++i) sum += a[i];"}),
    (r"$A \cup B = \emptyset \cap C \notin \mathbb{N} \subseteq \mathbb{Z} \subset \mathbb{Q} \subset \mathbb{C}$.", None),
    (r"$\forall x \in \mathbb{R}, \exists y : x \Rightarrow y \Leftarrow z \Longleftrightarrow w$.", None),
    (r"Tính $\prod_{i=1}^{3} i = 6$, $\partial f / \partial x$, $\nabla f$, $\approx 3.14 \pm 0.01 \mp 0.02 \div 2 \equiv 0$.", None),
    (r"Ký tự Hy Lạp: $\gamma, \delta, \lambda, \mu, \rho, \sigma, \phi, \varphi, \parallel, \angle$.", None),
    (r"Dấu dollar đơn lẻ $ không đóng và dấu {{ok}}.", None),
    (r"Công thức $$I = \int_{a}^{b} f(x)\,dx$$ nằm giữa đoạn văn.", None),
    (r"Biểu thức lồng nhau $\frac{\sqrt{x+1}}{x^{2n+1} + y_{i-1}}$.", None),
    (r"Kiểm tra ký hiệu $x \le y \ge z \ne w \cdot 5 \leftarrow 1 \rightarrow 2 \to 3$.", None),
    (r"Nội dung bình thường với dấu < & > ngoài công thức.", {"language": "", "code": ""}),
]


def verify_parity() -> None:
    assert rust_bridge.RUST_ENABLED, "RUST_ENABLED must be True"
    print(f"ENGINE: {rust_bridge.RUST_VERSION}")

    for idx, (text, snippet) in enumerate(TEST_CASES):
        py_rich = math_format._py_format_rich_html(text, snippet)
        rs_rich = rust_bridge.rust_format_rich_html(text, snippet)
        assert py_rich == rs_rich, f"Rich HTML mismatch at case {idx}:\nPY: {py_rich}\nRS: {rs_rich}"

        py_plain = math_format._py_format_plain_math(text)
        rs_plain = rust_bridge.rust_format_plain_math(text)
        assert py_plain == rs_plain, f"Plain Math mismatch at case {idx}:\nPY: {py_plain}\nRS: {rs_plain}"

        py_uni = math_format._py_format_unicode_math(text)
        rs_uni = rust_bridge.rust_format_unicode_math(text)
        assert py_uni == rs_uni, f"Unicode Math mismatch at case {idx}:\nPY: {py_uni}\nRS: {rs_uni}"

    vi_cases = [
        ("Toán học", "toan", True),
        ("Đề thi thử THPT Quốc gia môn Toán — Đề số 01", "de thi thu", True),
        ("Giải tích 12 nâng cao", "giai tich 12", True),
        ("Hóa học đại cương & vô cơ", "hoa hoc", True),
        ("Tiếng Anh học thuật", "tieng anh", True),
        ("Lịch sử Việt Nam cận đại", "lich su viet nam", True),
        ("Vật lí hạt nhân", "hoa hoc", False),
        ("Bất kỳ môn nào", "   ", True),
    ]
    for hay, nd, expected in vi_cases:
        py_res = math_format._py_match_vi(hay, nd)
        rs_res = rust_bridge.rust_match_vi(hay, nd)
        assert py_res == expected and rs_res == expected, f"VI mismatch ({hay!r}, {nd!r}): {py_res} vs {rs_res}"

    print(f"PARITY_OK: {len(TEST_CASES)} math/code cases (3 modes) + {len(vi_cases)} Vietnamese search cases = 100% EXACT MATCH")


def run_benchmark() -> None:
    sample_batch = [(txt, sn) for txt, sn in TEST_CASES[:16]]
    rounds = 250  # 250 * 16 = 4,000 rich HTML renders

    # Warmup
    for txt, sn in sample_batch:
        math_format._py_format_rich_html(txt, sn)
        rust_bridge.rust_format_rich_html(txt, sn)

    t0 = time.perf_counter()
    for _ in range(rounds):
        for txt, sn in sample_batch:
            math_format._py_format_rich_html(txt, sn)
    py_ms = (time.perf_counter() - t0) * 1000.0

    t1 = time.perf_counter()
    for _ in range(rounds):
        for txt, sn in sample_batch:
            rust_bridge.rust_format_rich_html(txt, sn)
    rs_ms = (time.perf_counter() - t1) * 1000.0

    speedup = py_ms / max(rs_ms, 0.001)
    print(f"BENCH_RICH_HTML ({rounds * len(sample_batch)} calls): Python={py_ms:.2f}ms | Rust={rs_ms:.2f}ms | Speedup={speedup:.2f}x")

    # Search benchmark (5,000 Vietnamese subject/exam comparisons)
    haystacks = ["Đề thi thử THPT Quốc gia môn Toán", "Hóa học hữu cơ nâng cao", "Vật lí dao động cơ", "Lịch sử Việt Nam hiện đại", "Tiếng Anh đọc hiểu"]
    needles = ["de thi thu", "hoa hoc", "vat li", "lich su viet nam", "khong khop"]
    t2 = time.perf_counter()
    for _ in range(400):
        for h in haystacks:
            for n in needles:
                math_format._py_match_vi(h, n)
    py_s_ms = (time.perf_counter() - t2) * 1000.0

    t3 = time.perf_counter()
    for _ in range(400):
        for h in haystacks:
            for n in needles:
                rust_bridge.rust_match_vi(h, n)
    rs_s_ms = (time.perf_counter() - t3) * 1000.0

    s_speedup = py_s_ms / max(rs_s_ms, 0.001)
    print(f"BENCH_VI_SEARCH (10000 calls): Python={py_s_ms:.2f}ms | Rust={rs_s_ms:.2f}ms | Speedup={s_speedup:.2f}x")


if __name__ == "__main__":
    verify_parity()
    run_benchmark()
