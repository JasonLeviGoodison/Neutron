import React, { useState } from "react";
import { motion } from "framer-motion";
import { normalizeBullets } from "../../utils/markdown";
import { insertIntoFrontmost } from "../../lib/tabInsert";
import GlassButton from "../ui/GlassButton";

type WithChildren = { children?: React.ReactNode };
type CodeProps = React.HTMLAttributes<HTMLElement> & {
  inline?: boolean;
  className?: string;
  children?: React.ReactNode;
};

const CodeRenderer = ({ inline, className, children, ...props }: CodeProps) => {
  const [copied, setCopied] = useState(false);
  const isInline = inline === true;
  if (isInline) {
    return (
      <code className="inline-code bg-white text-[#212121] border border-zinc-200" {...props}>
        {children}
      </code>
    );
  }

  let text = "";
  if (Array.isArray(children)) {
    text = children.map((c) => (typeof c === "string" ? c : String(c))).join("");
  } else {
    text = typeof children === "string" ? children : String(children ?? "");
  }
  const lines = text.split("\n");
  const isSingleLine = lines.length === 1 || (lines.length === 2 && lines[1].trim() === "");
  if (isSingleLine) {
    return (
      <code className="inline-code-block bg-white text-[#212121] border border-zinc-200" {...props}>
        {children}
      </code>
    );
  }

  const handleCopyBlock = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };
  const handleInsert = async () => {
    await insertIntoFrontmost(text);
  };
  return (
    <div className="code-block-wrapper" tabIndex={0}>
      <pre className="code-block bg-white text-[#212121] border border-zinc-200">
        <code {...props}>{children}</code>
      </pre>
      <div className="code-block-actions flex gap-2 mt-1.5 mb-1">
        <GlassButton
          onClick={handleInsert}
          title="Insert into frontmost app"
          className="text-[15px] leading-[14px] px-3 h-8 shadow-[0_1px_2px_rgba(0,0,0,0.08),_inset_0_1px_2px_rgba(255,255,255,0.25)]"
        >
          Insert
        </GlassButton>
        <GlassButton
          onClick={handleCopyBlock}
          title={copied ? "Copied" : "Copy"}
          className="text-[15px] leading-[14px] px-3 h-8 shadow-[0_1px_2px_rgba(0,0,0,0.08),_inset_0_1px_2px_rgba(255,255,255,0.25)]"
        >
          {copied ? (
            <motion.span
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              Copied
            </motion.span>
          ) : (
            "Copy"
          )}
        </GlassButton>
      </div>
    </div>
  );
};

export const buildMarkdownComponents = () => {
  return {
    code: CodeRenderer,
    blockquote: ({ children }: WithChildren) => (
      <blockquote className="blockquote text-[#374151]">{children}</blockquote>
    ),
    h1: ({ children }: WithChildren) => <h1 className="heading-1 text-[#111827]">{children}</h1>,
    h2: ({ children }: WithChildren) => <h2 className="heading-2 text-[#111827]">{children}</h2>,
    h3: ({ children }: WithChildren) => <h3 className="heading-3 text-[#1f2937]">{children}</h3>,
    h4: ({ children }: WithChildren) => <h4 className="heading-4 text-[#1f2937]">{children}</h4>,
    h5: ({ children }: WithChildren) => <h5 className="heading-5 text-[#1f2937]">{children}</h5>,
    h6: ({ children }: WithChildren) => <h6 className="heading-6 text-[#1f2937]">{children}</h6>,
    ul: ({ children }: WithChildren) => (
      <ul className="unordered-list text-[#212121]">{children}</ul>
    ),
    ol: ({ children }: WithChildren) => <ol className="ordered-list text-[#212121]">{children}</ol>,
    li: ({ children }: WithChildren) => <li className="text-[#212121]">{children}</li>,
    a: ({ href, children }: { href?: string; children?: React.ReactNode }) => (
      <a href={href} className="link text-[#2563eb]" target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ),
    p: ({ children }: WithChildren) => <p className="paragraph text-[#212121]">{children}</p>,
    table: ({ children }: WithChildren) => (
      <div className="table-container">
        <table className="table">{children}</table>
      </div>
    ),
    thead: ({ children }: WithChildren) => <thead className="table-header">{children}</thead>,
    th: ({ children }: WithChildren) => <th className="table-header-cell">{children}</th>,
    td: ({ children }: WithChildren) => <td className="table-cell">{children}</td>,
    hr: () => <hr className="horizontal-rule" />,
    strong: ({ children }: WithChildren) => <strong className="strong">{children}</strong>,
    em: ({ children }: WithChildren) => <em className="emphasis">{children}</em>,
  };
};

export const normalizeMarkdown = (text: string) => normalizeBullets(text);
