import { AlgorithmTemplate } from './types.js';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Export selected algorithm templates into a clean, competition-ready printable HTML handbook
 * (XCPC Standard Code Library / TRD format with A4 two-column/clean print CSS and Table of Contents).
 */
export function buildPrintableTemplateBookHtml(
  templates: AlgorithmTemplate[],
  options?: { title?: string; teamName?: string }
): string {
  const title = options?.title || 'CoderRec XCPC / 蓝桥杯 算法模板手册 (TRD)';
  const subtitle = options?.teamName || `生成日期：${new Date().toISOString().slice(0, 10)} · 共 ${templates.length} 份核心板子`;

  const grouped = new Map<string, AlgorithmTemplate[]>();
  for (const tpl of templates) {
    const cat = tpl.category || '通用模板';
    if (!grouped.has(cat)) grouped.set(cat, []);
    grouped.get(cat)!.push(tpl);
  }

  let tocHtml = '';
  let bodyHtml = '';
  let secIdx = 1;

  for (const [category, list] of grouped.entries()) {
    tocHtml += `<div class="toc-cat"><strong>${secIdx}. ${escapeHtml(category)}</strong><ul>`;
    bodyHtml += `<section class="cat-section"><h2>${secIdx}. ${escapeHtml(category)}</h2>`;

    list.forEach((tpl, i) => {
      const anchor = `tpl-${secIdx}-${i + 1}`;
      tocHtml += `<li><a href="#${anchor}">${secIdx}.${i + 1} ${escapeHtml(tpl.title)}</a> <span class="meta">(${escapeHtml(tpl.complexity || '通用')})</span></li>`;
      bodyHtml += `
        <article class="tpl-card" id="${anchor}">
          <div class="tpl-header">
            <h3>${secIdx}.${i + 1} ${escapeHtml(tpl.title)}</h3>
            <span class="badge">${escapeHtml(tpl.language.toUpperCase())} · ${escapeHtml(tpl.complexity || 'O(N)')}</span>
          </div>
          ${tpl.summary ? `<p class="summary">${escapeHtml(tpl.summary)}</p>` : ''}
          <pre><code>${escapeHtml(tpl.code || tpl.content)}</code></pre>
        </article>
      `;
    });

    tocHtml += `</ul></div>`;
    bodyHtml += `</section>`;
    secIdx++;
  }

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 12mm 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif;
      color: #1d1d1f;
      line-height: 1.45;
      max-width: 980px;
      margin: 0 auto;
      padding: 24px;
      background: #ffffff;
    }
    header {
      border-bottom: 2px solid #1d1d1f;
      padding-bottom: 12px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    header h1 { margin: 0; font-size: 22px; letter-spacing: -0.02em; }
    header p { margin: 4px 0 0; font-size: 12px; color: #6e6e73; }
    .print-btn {
      background: #0071e3; color: #fff; border: none; border-radius: 8px;
      padding: 8px 16px; font-size: 13px; cursor: pointer; font-weight: 500;
    }
    .toc {
      background: #f5f5f7;
      border-radius: 12px;
      padding: 16px 20px;
      margin-bottom: 24px;
      column-count: 2;
      column-gap: 28px;
    }
    .toc-cat { break-inside: avoid; margin-bottom: 10px; font-size: 13px; }
    .toc-cat ul { margin: 4px 0 0; padding-left: 18px; }
    .toc-cat a { color: #1d1d1f; text-decoration: none; }
    .toc-cat .meta { color: #86868b; font-size: 11px; }
    .cat-section h2 {
      font-size: 17px;
      border-bottom: 1px solid #d2d2d7;
      padding-bottom: 4px;
      margin-top: 22px;
    }
    .tpl-card { break-inside: avoid; margin-bottom: 16px; }
    .tpl-header { display: flex; justify-content: space-between; align-items: center; }
    .tpl-header h3 { margin: 8px 0 4px; font-size: 14px; }
    .badge {
      font-size: 11px; background: #e8e8ed; padding: 2px 8px;
      border-radius: 999px; color: #1d1d1f; font-family: "JetBrains Mono", Consolas, monospace;
    }
    .summary { margin: 2px 0 6px; font-size: 12px; color: #515154; }
    pre {
      margin: 0;
      padding: 10px 12px;
      background: #fafafa;
      border: 1px solid #e5e5ea;
      border-radius: 8px;
      font-family: "JetBrains Mono", "SF Mono", Consolas, monospace;
      font-size: 11px;
      line-height: 1.38;
      white-space: pre-wrap;
      word-break: break-all;
    }
    @media print {
      body { padding: 0; max-width: none; }
      .print-btn { display: none; }
      .toc { background: transparent; border: 1px solid #d2d2d7; }
    }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(subtitle)}</p>
    </div>
    <button class="print-btn" onclick="window.print()">打印 / 导出 PDF</button>
  </header>
  <div class="toc">${tocHtml}</div>
  <main>${bodyHtml}</main>
</body>
</html>`;
}
