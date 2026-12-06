"use client";

import React, { useMemo, useState } from "react";
import katex from "katex";
import { ZoomIn, X } from "lucide-react";
import type { MediaAttachment } from "@/lib/types";
import { CodeBlock } from "@/components/shared/CodeBlock";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderInlineFormatting(text: string): string {
  // Extract inline code `...` first so backticks don't break math or formatting
  const tokens: string[] = [];
  let work = text.replace(/`([^`]+)`/g, (_, code) => {
    const idx = tokens.length;
    tokens.push(
      `<code class="rounded-md bg-[#F7F7FC] px-1.5 py-0.5 text-[0.88em] font-mono-code text-[#303247] border border-[#ECE8F2]">${escapeHtml(code)}</code>`
    );
    return `\u0000CODE${idx}\u0000`;
  });

  // Render display math $$...$$ and \[...\]
  work = work.replace(/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]/g, (_, g1, g2) => {
    const tex = (g1 ?? g2 ?? "").trim();
    const idx = tokens.length;
    try {
      tokens.push(katex.renderToString(tex, { displayMode: true, throwOnError: false }));
    } catch {
      tokens.push(`<code>${escapeHtml(tex)}</code>`);
    }
    return `\u0000MATH${idx}\u0000`;
  });

  // Render inline math $...$ and \(...\)
  work = work.replace(/\$([^\n$]+?)\$|\\\(([\s\S]+?)\\\)/g, (_, g1, g2) => {
    const tex = (g1 ?? g2 ?? "").trim();
    const idx = tokens.length;
    try {
      tokens.push(katex.renderToString(tex, { displayMode: false, throwOnError: false }));
    } catch {
      tokens.push(`<code>${escapeHtml(tex)}</code>`);
    }
    return `\u0000MATH${idx}\u0000`;
  });

  // Safe inline images for local /uploads/ assets (e.g. equation images)
  work = work.replace(/!\[([^\]]*)\]\((\/uploads\/[a-zA-Z0-9_./-]+)\)/g, (_, alt, url) => {
    const idx = tokens.length;
    tokens.push(
      `<img src="${url}" alt="${escapeHtml(alt)}" class="inline-block max-h-16 align-middle mx-0.5 rounded" />`
    );
    return `\u0000IMG${idx}\u0000`;
  });

  // Escape remaining raw HTML
  work = escapeHtml(work);

  // Basic safe bold & italic markdown
  work = work.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  work = work.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
  work = work.replace(/\n/g, "<br/>");

  // Restore tokens
  work = work.replace(/\u0000(?:CODE|MATH|IMG)(\d+)\u0000/g, (_, i) => tokens[Number(i)] ?? "");
  return work;
}

export function RichContent({
  content,
  media,
  codeSnippet,
  className = "",
}: {
  content: string;
  media?: MediaAttachment[];
  codeSnippet?: { language: string; code: string } | null;
  className?: string;
}) {
  const [zoomImg, setZoomImg] = useState<MediaAttachment | null>(null);

  const segments = useMemo(() => {
    const parts: Array<{ type: "text" | "code"; value: string; lang?: string }> = [];
    const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = fenceRegex.exec(content || "")) !== null) {
      if (match.index > lastIndex) {
        parts.push({ type: "text", value: content.slice(lastIndex, match.index) });
      }
      parts.push({ type: "code", lang: match[1] || "plaintext", value: match[2] });
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < (content || "").length) {
      parts.push({ type: "text", value: content.slice(lastIndex) });
    }
    if (parts.length === 0 && content) {
      parts.push({ type: "text", value: content });
    }
    return parts;
  }, [content]);

  return (
    <div className={className}>
      {segments.map((seg, idx) =>
        seg.type === "code" ? (
          <CodeBlock key={idx} language={seg.lang ?? "plaintext"} code={seg.value} />
        ) : (
          <div
            key={idx}
            className="text-[#303247] leading-relaxed break-words"
            dangerouslySetInnerHTML={{ __html: renderInlineFormatting(seg.value) }}
          />
        )
      )}

      {codeSnippet && codeSnippet.code ? (
        <CodeBlock language={codeSnippet.language} code={codeSnippet.code} />
      ) : null}

      {Array.isArray(media) && media.length > 0 ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {media.map((img, i) => (
            <figure
              key={`${img.url}-${i}`}
              className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white p-2"
            >
              <button
                type="button"
                onClick={() => setZoomImg(img)}
                className="relative block w-full cursor-zoom-in overflow-hidden rounded-lg bg-slate-50"
                title="Nhấn để phóng to hình ảnh"
              >
                <img
                  src={img.url}
                  alt={img.alt || img.caption || "Hình minh họa câu hỏi"}
                  className="mx-auto max-h-64 w-auto object-contain"
                />
                <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-slate-900/75 px-2 py-1 text-[11px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <ZoomIn className="h-3.5 w-3.5" /> Phóng to
                </span>
              </button>
              {img.caption ? (
                <figcaption className="mt-1.5 text-center text-xs text-slate-500">
                  {img.caption}
                </figcaption>
              ) : null}
            </figure>
          ))}
        </div>
      ) : null}

      {zoomImg ? (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/80 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomImg(null)}
        >
          <div
            className="relative max-h-[92vh] max-w-4xl rounded-2xl bg-white p-3 shadow-2xl animate-modal-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomImg(null)}
              className="absolute right-3 top-3 rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200"
              aria-label="Đóng ảnh phóng to"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={zoomImg.url}
              alt={zoomImg.alt || zoomImg.caption || "Ảnh phóng to"}
              className="max-h-[80vh] w-auto mx-auto object-contain rounded-lg"
            />
            {zoomImg.caption ? (
              <p className="mt-2 text-center text-sm font-medium text-slate-700">
                {zoomImg.caption}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
