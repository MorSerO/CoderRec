import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Link2, Hash } from 'lucide-react';

interface MarkdownViewerProps {
  content: string;
  onNavigateWikiLink?: (target: string) => void;
  onSelectTag?: (tag: string) => void;
}

/**
 * Pre-process [[WikiLinks]] and inline #tags into custom coderrec:// scheme links
 * so ReactMarkdown renders them natively alongside KaTeX math and GFM tables!
 */
function preprocessSpecialSyntax(markdown: string): string {
  if (!markdown) return '';
  const parts = markdown.split(/(```[\s\S]*?```|`[^`\n]+`|\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g);
  return parts
    .map((segment, idx) => {
      // Odd segments are code blocks/spans or math expressions — leave untouched
      if (idx % 2 === 1) return segment;

      // 1. Replace [[Target]] or [[Target|Alias]]
      let transformed = segment.replace(
        /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g,
        (_m, rawTarget: string, rawAlias?: string) => {
          const target = rawTarget.trim();
          const label = (rawAlias || target).trim();
          return `[${label}](#wikilink:${encodeURIComponent(target)})`;
        }
      );

      // 2. Replace inline #tag/subtag (ignoring Markdown headings at start of line followed by space)
      transformed = transformed.replace(
        /(^|[\s(（])#([\p{L}\p{N}_\-]+(?:\/[\p{L}\p{N}_\-]+)*)/gu,
        (full, prefix: string, tagBody: string) => {
          if (/^\d+$/.test(tagBody)) return full;
          return `${prefix}[#${tagBody}](#tag:${encodeURIComponent(tagBody)})`;
        }
      );

      return transformed;
    })
    .join('');
}

export const MarkdownViewer: React.FC<MarkdownViewerProps> = ({
  content,
  onNavigateWikiLink,
  onSelectTag,
}) => {
  const processed = React.useMemo(() => preprocessSpecialSyntax(content), [content]);

  return (
    <div className="apple-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          a: ({ href, children }) => {
            const safeHref = href || '';
            if (safeHref.startsWith('#wikilink:')) {
              const target = decodeURIComponent(safeHref.slice('#wikilink:'.length));
              return (
                <button
                  type="button"
                  onClick={() => onNavigateWikiLink?.(target)}
                  title={`跳转至双向链接：${target}`}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md text-[13px] font-medium bg-[#0071e3]/10 text-[#0071e3] dark:bg-[#0a84ff]/20 dark:text-[#409cff] hover:bg-[#0071e3]/20 transition-colors align-baseline"
                >
                  <Link2 className="w-3 h-3 shrink-0" />
                  <span>{children}</span>
                </button>
              );
            }
            if (safeHref.startsWith('#tag:')) {
              const tag = decodeURIComponent(safeHref.slice('#tag:'.length));
              return (
                <button
                  type="button"
                  onClick={() => onSelectTag?.(tag)}
                  title={`筛选标签 #${tag}`}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 mx-0.5 rounded-full text-[12px] font-medium bg-amber-500/12 text-amber-700 dark:text-amber-300 dark:bg-amber-400/15 hover:opacity-80 transition-opacity align-baseline"
                >
                  <Hash className="w-2.5 h-2.5 shrink-0" />
                  <span>{String(children).replace(/^#/, '')}</span>
                </button>
              );
            }
            return (
              <a
                href={safeHref}
                onClick={(e) => {
                  e.preventDefault();
                  if (safeHref.startsWith('http')) {
                    window.coderrec.openExternal(safeHref);
                  }
                }}
                className="text-[#0071e3] dark:text-[#409cff] underline underline-offset-2 hover:opacity-80 cursor-pointer"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {processed}
      </ReactMarkdown>
    </div>
  );
};
