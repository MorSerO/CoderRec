import { TestCase } from './types.js';

export interface FetchedProblemContent {
  title?: string;
  statementMarkdown: string;
  fetchedSuccess: boolean;
}

function decodeHtmlEntities(html: string): string {
  const named: Record<string, string> = {
    '&nbsp;': ' ',
    '&lt;': '<',
    '&gt;': '>',
    '&amp;': '&',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&le;': ' \\le ',
    '&ge;': ' \\ge ',
    '&ne;': ' \\ne ',
    '&times;': ' \\times ',
    '&cdots;': ' \\cdots ',
    '&ldots;': ' \\ldots ',
    '&hellip;': '...',
    '&mdash;': '—',
    '&ndash;': '–',
    '&minus;': '-',
    '&infin;': ' \\infty ',
  };
  let out = html.replace(
    /&(?:nbsp|lt|gt|amp|quot|#39|apos|le|ge|ne|times|cdots|ldots|hellip|mdash|ndash|minus|infin);/gi,
    (m) => named[m.toLowerCase()] ?? m
  );
  out = out.replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(Number(dec)));
  out = out.replace(/&#x([0-9a-f]+);/gi, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)));
  return out;
}

/**
 * Convert OJ problem HTML fragments into clean, readable Markdown + KaTeX math.
 */
export function ojHtmlToMarkdown(rawHtml: string, baseOrigin = ''): string {
  if (!rawHtml) return '';

  let s = rawHtml
    // Remove scripts, styles, svg, buttons
    .replace(/<(script|style|svg|button|noscript)[^>]*>[\s\S]*?<\/\1>/gi, '')
    // Codeforces math markers: $$$$$$...$$$$$$ -> $$...$$ and $$$...$$$ -> $...$
    .replace(/\${6}([\s\S]*?)\${6}/g, '\n$$$$$1$$$$\n')
    .replace(/\${3}([\s\S]*?)\${3}/g, '$$$1$$')
    // MathJax script blocks <script type="math/tex">...</script> if any survived
    .replace(/\\\[([\s\S]*?)\\\]/g, '\n$$$$$1$$$$\n')
    .replace(/\\\(([\s\S]*?)\\\)/g, '$$$1$$');

  // AtCoder <var>x</var> -> $x$ (avoid double wrapping if already inside $)
  s = s.replace(/<var[^>]*>([\s\S]*?)<\/var>/gi, (_m, inner: string) => {
    const clean = decodeHtmlEntities(inner.replace(/<[^>]+>/g, '').trim());
    if (!clean) return '';
    if (clean.startsWith('$') && clean.endsWith('$')) return clean;
    return `$${clean}$`;
  });

  // Superscript & Subscript outside math (e.g. LeetCode 10<sup>5</sup> -> 10^5, a<sub>i</sub> -> a_i)
  s = s.replace(/<sup[^>]*>([\s\S]*?)<\/sup>/gi, (_m, inner: string) => {
    const t = inner.replace(/<[^>]+>/g, '').trim();
    return t.length > 1 ? `^{${t}}` : `^${t}`;
  });
  s = s.replace(/<sub[^>]*>([\s\S]*?)<\/sub>/gi, (_m, inner: string) => {
    const t = inner.replace(/<[^>]+>/g, '').trim();
    return t.length > 1 ? `_{${t}}` : `_${t}`;
  });

  // Preformatted code blocks <pre>...</pre>
  s = s.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_m, inner: string) => {
    const withNewlines = inner
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/div>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, '');
    const decoded = decodeHtmlEntities(withNewlines).trim();
    return `\n\n\`\`\`text\n${decoded}\n\`\`\`\n\n`;
  });

  // Inline code
  s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, (_m, inner: string) => {
    const decoded = decodeHtmlEntities(inner.replace(/<[^>]+>/g, '')).trim();
    return decoded ? `\`${decoded}\`` : '';
  });

  // Images
  s = s.replace(/<img[^>]*src=["']([^"']+)["'][^>]*>/gi, (_m, src: string) => {
    let fullUrl = src.trim();
    if (fullUrl.startsWith('//')) fullUrl = `https:${fullUrl}`;
    else if (fullUrl.startsWith('/') && baseOrigin) fullUrl = `${baseOrigin}${fullUrl}`;
    return `\n\n![](${fullUrl})\n\n`;
  });

  // Headings
  s = s.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n\n## $1\n\n');
  s = s.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n\n## $1\n\n');
  s = s.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n\n### $1\n\n');
  s = s.replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, '\n\n#### $1\n\n');

  // Bold & Italic
  s = s.replace(/<(strong|b)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi, '**$2**');
  s = s.replace(/<(em|i)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi, '*$2*');

  // Lists
  s = s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1');
  s = s.replace(/<\/?(ul|ol)[^>]*>/gi, '\n\n');

  // Paragraphs, breaks, divs, sections
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/(p|div|section|blockquote|tr)>/gi, '\n\n');
  s = s.replace(/<(blockquote)[^>]*>/gi, '\n> ');

  // Strip remaining HTML tags
  s = s.replace(/<[^>]+>/g, '');

  // Decode HTML entities
  s = decodeHtmlEntities(s);

  // Clean up excessive blank lines & spaces
  s = s
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return s;
}

async function fetchTextWithTimeout(url: string, init?: RequestInit, timeoutMs = 8500): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/json,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        ...(init?.headers || {}),
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================================
// Platform-Specific Extractors
// ============================================================================

async function fetchLuoguStatement(url: string): Promise<FetchedProblemContent | null> {
  const html = await fetchTextWithTimeout(url);

  // 1. Modern Luogu lentille-context JSON script
  const lentilleMatch = html.match(
    /<script[^>]*id=["']lentille-context["'][^>]*>([\s\S]*?)<\/script>/i
  );
  if (lentilleMatch) {
    try {
      const ctx = JSON.parse(lentilleMatch[1].trim());
      const prob = ctx?.data?.problem;
      const content = prob?.content;
      if (content) {
        const sections: string[] = [];
        if (content.background?.trim()) {
          sections.push(`## 题目背景\n\n${content.background.trim()}`);
        }
        if (content.description?.trim()) {
          sections.push(`## 题目描述\n\n${content.description.trim()}`);
        }
        if (content.formatI?.trim()) {
          sections.push(`## 输入格式\n\n${content.formatI.trim()}`);
        }
        if (content.formatO?.trim()) {
          sections.push(`## 输出格式\n\n${content.formatO.trim()}`);
        }
        if (Array.isArray(prob.samples) && prob.samples.length > 0) {
          const sampleMd = prob.samples
            .map(
              (sp: [string, string], i: number) =>
                `### 样例 #${i + 1}\n\n**输入**\n\`\`\`text\n${(sp[0] || '').trim()}\n\`\`\`\n\n**输出**\n\`\`\`text\n${(sp[1] || '').trim()}\n\`\`\``
            )
            .join('\n\n');
          sections.push(`## 题目样例\n\n${sampleMd}`);
        }
        if (content.hint?.trim()) {
          sections.push(`## 说明 / 数据范围\n\n${content.hint.trim()}`);
        }
        if (sections.length > 0) {
          return {
            title: prob.title,
            statementMarkdown: sections.join('\n\n'),
            fetchedSuccess: true,
          };
        }
      }
    } catch {
      // fall through to _feInjection
    }
  }

  // 2. Legacy Luogu window._feInjection
  const feMatch = html.match(/decodeURIComponent\(["']([^"']+)["']\)/);
  if (feMatch) {
    try {
      const data = JSON.parse(decodeURIComponent(feMatch[1]));
      const prob = data?.currentData?.problem;
      if (prob) {
        const sections: string[] = [];
        if (prob.background?.trim()) sections.push(`## 题目背景\n\n${prob.background.trim()}`);
        if (prob.description?.trim()) sections.push(`## 题目描述\n\n${prob.description.trim()}`);
        if (prob.inputFormat?.trim()) sections.push(`## 输入格式\n\n${prob.inputFormat.trim()}`);
        if (prob.outputFormat?.trim()) sections.push(`## 输出格式\n\n${prob.outputFormat.trim()}`);
        if (prob.hint?.trim()) sections.push(`## 说明 / 数据范围\n\n${prob.hint.trim()}`);
        if (sections.length > 0) {
          return {
            title: prob.title,
            statementMarkdown: sections.join('\n\n'),
            fetchedSuccess: true,
          };
        }
      }
    } catch {
      // ignore
    }
  }

  return null;
}

async function fetchLeetCodeStatement(url: string): Promise<FetchedProblemContent | null> {
  const slugMatch = url.match(/problems\/([a-z0-9\-]+)/i);
  if (!slugMatch) return null;
  const slug = slugMatch[1];
  const isCn = url.includes('leetcode.cn');
  const endpoint = isCn ? 'https://leetcode.cn/graphql/' : 'https://leetcode.com/graphql';

  const query = `
    query questionContent($titleSlug: String!) {
      question(titleSlug: $titleSlug) {
        title
        translatedTitle
        content
        translatedContent
      }
    }
  `;

  const raw = await fetchTextWithTimeout(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { titleSlug: slug } }),
  });

  const parsed = JSON.parse(raw);
  const q = parsed?.data?.question;
  const htmlContent = q?.translatedContent || q?.content;
  if (!htmlContent) return null;

  const md = ojHtmlToMarkdown(htmlContent, isCn ? 'https://leetcode.cn' : 'https://leetcode.com');
  if (!md) return null;

  return {
    title: q.translatedTitle || q.title,
    statementMarkdown: `## 题目描述\n\n${md}`,
    fetchedSuccess: true,
  };
}

async function fetchAtCoderStatement(url: string): Promise<FetchedProblemContent | null> {
  const html = await fetchTextWithTimeout(url);
  // Prefer English span if available, otherwise full #task-statement
  const enMatch = html.match(/<span[^>]*class=["']lang-en["'][^>]*>([\s\S]*?)<\/span>\s*<\/span>/i);
  const taskMatch = html.match(/<div[^>]*id=["']task-statement["'][^>]*>([\s\S]*?)<\/div>\s*<!--/i) ||
    html.match(/<div[^>]*id=["']task-statement["'][^>]*>([\s\S]*)/i);

  let fragment = enMatch ? enMatch[1] : taskMatch ? taskMatch[1] : '';
  if (!fragment) return null;

  // Trim trailing footer outside task-statement if greedy fallback matched
  const hrSplit = fragment.split(/<div[^>]*class=["']div-btn-copy["']/i);
  if (hrSplit.length > 0 && fragment.length > 40000) {
    fragment = fragment.slice(0, 35000);
  }

  const md = ojHtmlToMarkdown(fragment, 'https://atcoder.jp');
  if (md.length < 30) return null;

  return {
    statementMarkdown: md,
    fetchedSuccess: true,
  };
}

function extractDivByClass(html: string, classKeyword: string): string | null {
  const regex = new RegExp(
    `<div[^>]*class=["'][^"']*${classKeyword}[^"']*["'][^>]*>`,
    'i'
  );
  const match = regex.exec(html);
  if (!match) return null;

  let depth = 1;
  let pos = match.index + match[0].length;
  const tagRe = /<\/?div\b[^>]*>/gi;
  tagRe.lastIndex = pos;

  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(html)) !== null) {
    if (m[0].startsWith('</')) {
      depth--;
      if (depth === 0) {
        return html.slice(pos, m.index);
      }
    } else if (!m[0].endsWith('/>')) {
      depth++;
    }
  }
  return html.slice(pos, Math.min(html.length, pos + 25000));
}

async function fetchGenericOjStatement(url: string): Promise<FetchedProblemContent | null> {
  const parsedUrl = new URL(url);
  const origin = parsedUrl.origin;
  const html = await fetchTextWithTimeout(url);

  // Common OJ problem statement containers (Codeforces, NowCoder, AcWing, QOJ, Hydro/UOJ/LOJ)
  const candidateClasses = [
    'problem-statement',
    'terminal-topic-des',
    'question-intr',
    'martor-preview',
    'problem-content',
    'problem_content',
    'topic-content',
    'content-description',
  ];

  for (const cls of candidateClasses) {
    const inner = extractDivByClass(html, cls);
    if (inner && inner.length > 40) {
      const md = ojHtmlToMarkdown(inner, origin);
      if (md.length >= 30) {
        return {
          statementMarkdown: md,
          fetchedSuccess: true,
        };
      }
    }
  }

  // Fallback to <article> or <main>
  const articleMatch =
    html.match(/<article[^>]*>([\s\S]*?)<\/article>/i) ||
    html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  if (articleMatch) {
    const md = ojHtmlToMarkdown(articleMatch[1], origin);
    if (md.length >= 40) {
      return {
        statementMarkdown: md,
        fetchedSuccess: true,
      };
    }
  }

  return null;
}

/**
 * Fetch and convert a concrete problem statement from an OJ URL into clean Markdown + KaTeX.
 * Never throws; returns fallback formatted Markdown with samples if network/site blocks scraping.
 */
export async function fetchProblemStatementFromUrl(
  url: string,
  fallbackInfo?: {
    source?: string;
    oj?: string;
    timeLimitMs?: number;
    memoryLimitMb?: number;
    testCases?: TestCase[];
  }
): Promise<FetchedProblemContent> {
  const cleanUrl = (url || '').trim();
  if (/^https?:\/\//i.test(cleanUrl)) {
    try {
      const lower = cleanUrl.toLowerCase();
      let extracted: FetchedProblemContent | null = null;

      if (lower.includes('luogu.com.cn')) {
        extracted = await fetchLuoguStatement(cleanUrl);
      } else if (lower.includes('leetcode.cn') || lower.includes('leetcode.com')) {
        extracted = await fetchLeetCodeStatement(cleanUrl);
      } else if (lower.includes('atcoder.jp')) {
        extracted = await fetchAtCoderStatement(cleanUrl);
      }

      if (!extracted) {
        extracted = await fetchGenericOjStatement(cleanUrl);
      }

      if (extracted && extracted.statementMarkdown.trim().length > 25) {
        return extracted;
      }
    } catch {
      // Graceful fallback below if offline or site requires interactive login/anti-bot
    }
  }

  // Fallback: still format concrete sample input/output blocks right in the statement!
  const cases = fallbackInfo?.testCases || [];
  const samplesSection =
    cases.length > 0
      ? `\n\n## 示例输入与输出\n\n` +
        cases
          .map(
            (tc, idx) =>
              `### ${tc.name || `示例 #${idx + 1}`}\n\n**输入**\n\`\`\`text\n${tc.input.trim()}\n\`\`\`\n\n**输出**\n\`\`\`text\n${tc.expectedOutput.trim()}\n\`\`\``
          )
          .join('\n\n')
      : '';

  return {
    fetchedSuccess: false,
    statementMarkdown: `## 题目信息\n\n- 来源：${fallbackInfo?.source || fallbackInfo?.oj || '未知'}\n- 原题链接：${cleanUrl || '无'}\n- 时空限制：${fallbackInfo?.timeLimitMs || 1000} ms / ${fallbackInfo?.memoryLimitMb || 256} MB\n\n## 题目描述\n\n> 该网站启用了访问保护或需要登录，未能自动拉取正文（已为您完整导入 ${cases.length} 组测试样例）。您可直接在此粘贴题面正文。${samplesSection}`,
  };
}
