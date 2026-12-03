"use client";

import React, { useMemo, useState } from "react";
import hljs from "highlight.js";
import { Check, Copy, Terminal } from "lucide-react";

export function CodeBlock({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);

  const highlighted = useMemo(() => {
    try {
      const lang = hljs.getLanguage(language) ? language : "plaintext";
      return hljs.highlight(code, { language: lang }).value;
    } catch {
      return code
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    }
  }, [code, language]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[#ECE8F2] bg-[#F7F7FC]">
      <div className="flex items-center justify-between border-b border-[#ECE8F2] bg-[#F1EFF9] px-3.5 py-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#55576A] uppercase tracking-wide">
          <Terminal className="h-3.5 w-3.5" />
          <span>{language || "code"}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium text-[#55576A] hover:bg-white hover:text-[#303247] cursor-pointer"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[#1F6E4C]" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? "Đã chép" : "Sao chép"}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-xs sm:text-sm leading-relaxed font-mono-code text-[#303247]">
        <code dangerouslySetInnerHTML={{ __html: highlighted }} />
      </pre>
    </div>
  );
}
