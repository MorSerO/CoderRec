import path from 'node:path';

/**
 * Normalize a category or Vault-relative path to clean POSIX slashes without leading/trailing slash.
 */
export function normalizeCategoryPath(cat?: string): string {
  if (!cat) return '未分类';
  const cleaned = cat
    .replace(/\\/g, '/')
    .split('/')
    .map((seg) => sanitizeFilenameSegment(seg.trim()))
    .filter(Boolean)
    .join('/');
  return cleaned || '未分类';
}

/**
 * Sanitize a single directory/file name segment for Windows/macOS/Linux compatibility.
 */
export function sanitizeFilenameSegment(input: string): string {
  return input
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^\.+|\.+$/g, '')
    .trim();
}

/**
 * Generate a stable Problem ID from OJ + problemCode or title.
 */
export function buildProblemId(oj?: string, problemCode?: string, title?: string): string {
  const prefixMap: Record<string, string> = {
    codeforces: 'CF',
    luogu: 'LG',
    洛谷: 'LG',
    atcoder: 'AT',
    lanqiao: 'LQ',
    蓝桥杯: 'LQ',
    nowcoder: 'NC',
    牛客: 'NC',
    leetcode: 'LC',
    qoj: 'QOJ',
    hdu: 'HDU',
    acwing: 'ACW',
  };
  const ojKey = (oj || '').trim().toLowerCase();
  const prefix = prefixMap[ojKey] || sanitizeFilenameSegment(oj || 'PROB').toUpperCase().slice(0, 6) || 'PROB';
  const code = sanitizeFilenameSegment((problemCode || '').trim()).replace(/\s+/g, '');
  if (code) {
    if (code.toUpperCase().startsWith(`${prefix}-`)) {
      return code;
    }
    return `${prefix}-${code}`;
  }
  const slug = sanitizeFilenameSegment(title || 'Untitled')
    .replace(/\s+/g, '-')
    .slice(0, 32);
  return `${prefix}-${slug}`;
}

/**
 * Clean tag string: remove leading '#', normalize slashes, trim segments.
 */
export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .replace(/\\/g, '/')
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean)
    .join('/');
}

export function normalizeTags(tags?: string[]): string[] {
  if (!tags || !Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tags) {
    const n = normalizeTag(String(t));
    if (n && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

/**
 * Extract Obsidian-style [[WikiLinks]] from Markdown text.
 * Supports [[Target]] and [[Target|Alias]] and [[Target#Heading]].
 */
export function extractWikiLinks(markdown: string): string[] {
  if (!markdown) return [];
  const withoutCode = markdown.replace(/```[\s\S]*?```/g, '');
  const regex = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g;
  const links = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = regex.exec(withoutCode)) !== null) {
    const target = match[1]?.trim();
    if (target) {
      links.add(target);
    }
  }
  return Array.from(links);
}

/**
 * Extract inline Obsidian-style #tags (including hierarchical #DP/区间DP) from Markdown text,
 * ignoring Markdown headings (# Heading) and fenced code blocks.
 */
export function extractInlineTags(markdown: string): string[] {
  if (!markdown) return [];
  const withoutCode = markdown
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`]*`/g, '');
  const regex = /(?:^|\s)#([\p{L}\p{N}_\-]+(?:\/[\p{L}\p{N}_\-]+)*)/gu;
  const found = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = regex.exec(withoutCode)) !== null) {
    const tag = normalizeTag(match[1]);
    if (tag && !/^\d+$/.test(tag)) {
      found.add(tag);
    }
  }
  return Array.from(found);
}

export function detectLanguageFromFilename(filename: string): 'cpp' | 'python' | 'java' | 'other' {
  const ext = path.extname(filename).toLowerCase();
  if (['.cpp', '.cc', '.cxx', '.c', '.hpp', '.h'].includes(ext)) return 'cpp';
  if (['.py'].includes(ext)) return 'python';
  if (['.java'].includes(ext)) return 'java';
  return 'other';
}

/**
 * Normalize judge output (trim trailing whitespace on each line and trailing empty lines, standard competitive programming token/line comparison).
 */
export function normalizeJudgeOutput(output: string): string {
  return output
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trimEnd();
}

/**
 * Compute next spaced-repetition review timestamp based on quality rating ('hard' | 'good' | 'easy')
 * and previous reviewCount.
 */
export function computeNextReviewDate(
  rating: 'hard' | 'good' | 'easy',
  currentReviewCount: number,
  now: Date = new Date()
): { nextReviewAt: string; nextMasteryDelta: number; nextCount: number } {
  const intervalsGood = [1, 3, 7, 14, 30, 60];
  const intervalsEasy = [3, 7, 15, 30, 60, 120];
  let days = 1;
  let nextCount = currentReviewCount + 1;
  let nextMasteryDelta = 0;

  if (rating === 'hard') {
    days = 1;
    nextCount = Math.max(0, currentReviewCount - 1);
    nextMasteryDelta = -1;
  } else if (rating === 'good') {
    days = intervalsGood[Math.min(currentReviewCount, intervalsGood.length - 1)];
    nextMasteryDelta = currentReviewCount >= 1 ? 1 : 0;
  } else {
    days = intervalsEasy[Math.min(currentReviewCount, intervalsEasy.length - 1)];
    nextMasteryDelta = 1;
  }

  const target = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  return {
    nextReviewAt: target.toISOString(),
    nextMasteryDelta,
    nextCount,
  };
}

export function toPosixRelative(from: string, to: string): string {
  return path.relative(from, to).replace(/\\/g, '/');
}
