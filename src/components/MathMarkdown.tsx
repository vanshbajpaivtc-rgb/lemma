import React from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';

interface MathMarkdownProps {
  content: string;
  compact?: boolean;
  className?: string;
}

function normalizeLatexDelimiters(input: string): string {
  return input
    .replace(/\\\[([\s\S]*?)\\\]/g, (_match, expr: string) => `$$${expr}$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_match, expr: string) => `$${expr}$`);
}

export const MathMarkdown: React.FC<MathMarkdownProps> = React.memo(
  ({ content, compact = false, className = '' }) => {
    const normalized = normalizeLatexDelimiters(content);

    return (
      <div
        className={`math-prose text-[15px] text-slate-800 break-words ${
          compact ? 'math-prose-compact text-[14px]' : ''
        } ${className}`}
      >
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false }]]}
        >
          {normalized}
        </ReactMarkdown>
      </div>
    );
  }
);

MathMarkdown.displayName = 'MathMarkdown';
