import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import hljs from 'highlight.js/lib/core';
import cpp from 'highlight.js/lib/languages/cpp';
import c from 'highlight.js/lib/languages/c';
import python from 'highlight.js/lib/languages/python';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import rust from 'highlight.js/lib/languages/rust';
import go from 'highlight.js/lib/languages/go';
import csharp from 'highlight.js/lib/languages/csharp';
import kotlin from 'highlight.js/lib/languages/kotlin';
import bash from 'highlight.js/lib/languages/bash';
import json from 'highlight.js/lib/languages/json';
import sql from 'highlight.js/lib/languages/sql';
import yaml from 'highlight.js/lib/languages/yaml';
import plaintext from 'highlight.js/lib/languages/plaintext';
import { Link2, Hash, Copy, Check } from 'lucide-react';

// Register mainstream algorithm & development languages
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('c++', cpp);
hljs.registerLanguage('cc', cpp);
hljs.registerLanguage('cxx', cpp);
hljs.registerLanguage('c', c);
hljs.registerLanguage('python', python);
hljs.registerLanguage('py', python);
hljs.registerLanguage('java', java);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('js', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('ts', typescript);
hljs.registerLanguage('rust', rust);
hljs.registerLanguage('rs', rust);
hljs.registerLanguage('go', go);
hljs.registerLanguage('csharp', csharp);
hljs.registerLanguage('cs', csharp);
hljs.registerLanguage('kotlin', kotlin);
hljs.registerLanguage('kt', kotlin);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sh', bash);
hljs.registerLanguage('shell', bash);
hljs.registerLanguage('json', json);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('yml', yaml);
hljs.registerLanguage('text', plaintext);
hljs.registerLanguage('txt', plaintext);
hljs.registerLanguage('plaintext', plaintext);

const LANG_DISPLAY_NAMES: Record<string, string> = {
  cpp: 'C++',
  'c++': 'C++',
  cc: 'C++',
  cxx: 'C++',
  c: 'C',
  python: 'Python',
  py: 'Python',
  java: 'Java',
  javascript: 'JavaScript',
  js: 'JavaScript',
  typescript: 'TypeScript',
  ts: 'TypeScript',
  rust: 'Rust',
  rs: 'Rust',
  go: 'Go',
  csharp: 'C#',
  cs: 'C#',
  kotlin: 'Kotlin',
  kt: 'Kotlin',
  bash: 'Bash',
  sh: 'Shell',
  shell: 'Shell',
  json: 'JSON',
  sql: 'SQL',
  yaml: 'YAML',
  yml: 'YAML',
  text: '样例 / 文本',
  txt: '文本',
  plaintext: '文本',
};

const HighlightedCodeBlock: React.FC<{ rawLang: string; code: string }> = ({
  rawLang,
  code,
}) => {
  const [copied, setCopied] = React.useState(false);
  const normLang = rawLang.trim().toLowerCase();

  const highlightedHtml = React.useMemo(() => {
    try {
      if (normLang && hljs.getLanguage(normLang)) {
        return hljs.highlight(code, { language: normLang, ignoreIllegals: true }).value;
      }
      if (!normLang) {
        return hljs.highlightAuto(code, ['cpp', 'python', 'java', 'javascript', 'json', 'bash']).value;
      }
    } catch {
      // Fallback to escaped text below
    }
    return code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }, [code, normLang]);

  const displayLang =
    LANG_DISPLAY_NAMES[normLang] || (normLang ? normLang.toUpperCase() : 'CODE');

  const isPlainSample = normLang === 'text' || normLang === 'txt' || normLang === 'plaintext';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <div className="apple-codeblock my-3.5 rounded-xl border overflow-hidden">
      <div className="apple-codeblock-header px-3.5 py-1.5 flex items-center justify-between border-b select-none">
        <span className="text-[11px] font-mono font-semibold tracking-wide text-[var(--text-secondary)]">
          {displayLang}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-500" />
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">已复制</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>{isPlainSample ? '复制样例' : '复制代码'}</span>
            </>
          )}
        </button>
      </div>
      <pre className="!m-0 !border-0 !rounded-none !bg-transparent overflow-x-auto">
        <code
          className="hljs block font-mono text-[12.8px] leading-[1.6]"
          dangerouslySetInnerHTML={{ __html: highlightedHtml }}
        />
      </pre>
    </div>
  );
};

interface MarkdownViewerProps {
  content: string;
  onNavigateWikiLink?: (target: string) => void;
  onSelectTag?: (tag: string) => void;
}

function extractTextFromChildren(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTextFromChildren).join('');
  }
  if (React.isValidElement(node) && node.props) {
    return extractTextFromChildren((node.props as { children?: React.ReactNode }).children);
  }
  return '';
}

/**
 * Pre-process [[WikiLinks]] and inline #tags into custom scheme links
 * so ReactMarkdown renders them natively alongside KaTeX math and GFM tables.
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
          pre: ({ children }) => {
            const childArr = React.Children.toArray(children);
            const first = childArr[0];
            let rawLang = '';
            let rawCode = '';

            if (React.isValidElement(first)) {
              const childProps = first.props as {
                className?: string;
                children?: React.ReactNode;
              };
              const cls = childProps.className || '';
              const match = cls.match(/language-([^\s]+)/);
              if (match) rawLang = match[1];
              rawCode = extractTextFromChildren(childProps.children).replace(/\n$/, '');
            } else {
              rawCode = extractTextFromChildren(children).replace(/\n$/, '');
            }

            return <HighlightedCodeBlock rawLang={rawLang} code={rawCode} />;
          },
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
