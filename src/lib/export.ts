import type { Block, NotePage, StudyDocument } from './types';
import { assetDataUrl } from './assets';
import { desktop, saveFile } from './desktop';
import { escapeHtml, stripHtml } from './utils';

export type ExportFormat = 'pdf' | 'png' | 'jpg' | 'html' | 'md' | 'txt' | 'docx' | 'pptx';

export interface ExportFormatInfo {
  id: ExportFormat;
  label: string;
  extension: string;
  available: boolean;
  hint?: string;
}

/**
 * Export architecture: every format goes through `exportDocument`. Formats the
 * first release cannot produce faithfully are marked unavailable instead of
 * pretending to work.
 */
export const EXPORT_FORMATS: ExportFormatInfo[] = [
  { id: 'pdf', label: 'PDF', extension: 'pdf', available: true, hint: 'Vector PDF via the desktop print engine' },
  { id: 'png', label: 'PNG image', extension: 'png', available: true },
  { id: 'jpg', label: 'JPG image', extension: 'jpg', available: true },
  { id: 'html', label: 'HTML', extension: 'html', available: true },
  { id: 'md', label: 'Markdown', extension: 'md', available: true },
  { id: 'txt', label: 'Plain text', extension: 'txt', available: true },
  {
    id: 'docx',
    label: 'Word (.docx)',
    extension: 'docx',
    available: false,
    hint: 'Not available in 1.0 — planned',
  },
  {
    id: 'pptx',
    label: 'PowerPoint (.pptx)',
    extension: 'pptx',
    available: false,
    hint: 'Not available in 1.0 — planned',
  },
];

const blockInnerHtml = async (block: Block): Promise<string> => {
  if (block.type === 'image') {
    const src = block.image?.src ?? (block.image?.attachmentId ? (await assetDataUrl(block.image.attachmentId)) ?? '' : '');
    if (!src) return '<p class="muted">[missing image]</p>';
    return `<img src="${src}" alt="${escapeHtml(block.image?.alt ?? '')}" style="width:${block.image?.width ?? 420}px" />`;
  }
  if (block.type === 'table') {
    const rows = block.table?.rows ?? [];
    const header = block.table?.header ? rows[0] : undefined;
    const body = block.table?.header ? rows.slice(1) : rows;
    const headHtml = header
      ? `<thead><tr>${header
          .map((cell) => `<th>${escapeHtml(stripHtml(cell))}</th>`)
          .join('')}</tr></thead>`
      : '';
    const bodyHtml = body
      .map(
        (row) =>
          `<tr>${row.map((cell) => `<td>${escapeHtml(stripHtml(cell))}</td>`).join('')}</tr>`,
      )
      .join('');
    return `<table>${headHtml}<tbody>${bodyHtml}</tbody></table>`;
  }
  if (block.type === 'divider') return '<hr />';
  if (block.type === 'code') return `<pre><code>${escapeHtml(block.text)}</code></pre>`;
  if (block.type === 'math') return `<div class="math">${escapeHtml(block.text)}</div>`;

  const inner = block.text || '<span class="muted">—</span>';
  switch (block.type) {
    case 'heading1':
      return `<h1>${inner}</h1>`;
    case 'heading2':
      return `<h2>${inner}</h2>`;
    case 'heading3':
      return `<h3>${inner}</h3>`;
    case 'quote':
      return `<blockquote>${inner}</blockquote>`;
    case 'callout':
      return `<div class="callout">${inner}</div>`;
    case 'bullet':
      return `<div class="line bullet"><span class="marker">•</span><div>${inner}</div></div>`;
    case 'numbered':
      return `<div class="line numbered"><span class="marker">1.</span><div>${inner}</div></div>`;
    case 'checklist':
      return `<div class="line checklist"><span class="marker">${block.checked ? '☑' : '☐'}</span><div>${inner}</div></div>`;
    default:
      return `<p>${inner}</p>`;
  }
};

const styleAttr = (block: Block): string => {
  const style = block.style;
  if (!style) return '';
  const parts: string[] = [];
  if (style.align) parts.push(`text-align:${style.align}`);
  if (style.color && style.color !== 'muted' && style.color !== 'accent') parts.push(`color:${style.color}`);
  if (style.highlight) parts.push(`background:${style.highlight}`);
  if (style.fontFamily) parts.push(`font-family:${style.fontFamily}`);
  if (style.fontSize) parts.push(`font-size:${style.fontSize}px`);
  if (style.fontWeight) parts.push(`font-weight:${style.fontWeight}`);
  if (style.lineHeight) parts.push(`line-height:${style.lineHeight}`);
  if (style.letterSpacing) parts.push(`letter-spacing:${style.letterSpacing}px`);
  return parts.length ? ` style="${parts.join(';')}"` : '';
};

const pageToHtml = async (page: NotePage, index: number): Promise<string> => {
  const blocks = await Promise.all(
    page.blocks.map(async (block) => `<div class="block"${styleAttr(block)}>${await blockInnerHtml(block)}</div>`),
  );
  return `<section class="page"><header class="page-head"><span>${escapeHtml(page.title)}</span><span class="muted">${index + 1}</span></header>${blocks.join('\n')}</section>`;
};

export const EXPORT_CSS = `
  :root { color-scheme: light; }
  body { font-family: "Segoe UI", "Vazirmatn", Tahoma, system-ui, sans-serif; background: #F3F1EB; color: #2A2B28; margin: 0; padding: 32px; }
  .document { max-width: 780px; margin: 0 auto; }
  .page { background: #FBFAF5; border: 1px solid #DDD8CD; border-radius: 8px; padding: 48px 56px; margin-bottom: 24px; box-shadow: 0 1px 2px rgba(0,0,0,.04); }
  .page-head { display: flex; justify-content: space-between; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: #7C7C72; border-bottom: 1px solid #E4DFD4; padding-bottom: 10px; margin-bottom: 28px; }
  h1 { font-size: 30px; line-height: 1.25; margin: 18px 0 10px; font-weight: 650; letter-spacing: -0.01em; }
  h2 { font-size: 21px; line-height: 1.3; margin: 26px 0 8px; font-weight: 600; }
  h3 { font-size: 16px; margin: 20px 0 6px; font-weight: 600; }
  p, .line { font-size: 14.5px; line-height: 1.7; margin: 8px 0; }
  .line { display: flex; gap: 10px; align-items: flex-start; }
  .marker { color: #6B6A64; min-width: 16px; }
  .muted { color: #8A887E; }
  blockquote { border-left: 3px solid #CFC9BC; margin: 14px 0; padding: 4px 0 4px 16px; color: #55564F; font-style: italic; }
  .callout { background: #E8EFEA; border: 1px solid #CBD8D1; border-radius: 8px; padding: 14px 16px; margin: 14px 0; }
  pre { background: #232725; color: #E4E2DA; padding: 14px 16px; border-radius: 8px; overflow-x: auto; font-family: "Cascadia Code", Consolas, monospace; font-size: 12.5px; }
  .math { font-family: "Cambria Math", "Latin Modern Math", Georgia, serif; font-size: 18px; padding: 10px 14px; background: #EFECE4; border-radius: 6px; }
  table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13.5px; }
  th, td { border: 1px solid #D8D3C7; padding: 8px 10px; text-align: left; vertical-align: top; }
  th { background: #EFECE4; font-weight: 600; }
  img { max-width: 100%; border-radius: 6px; }
  hr { border: none; border-top: 1px solid #DDD8CD; margin: 22px 0; }
  @media print { body { background: #fff; padding: 0; } .page { border: none; box-shadow: none; border-radius: 0; page-break-after: always; padding: 24px 8px; } }
`;

export const docToHtml = async (doc: StudyDocument): Promise<string> => {
  const pages = await Promise.all(doc.pages.map((page, index) => pageToHtml(page, index)));
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><title>${escapeHtml(doc.title)}</title><style>${EXPORT_CSS}</style></head>
<body><main class="document">${pages.join('\n')}</main></body></html>`;
};

export const docToMarkdown = (doc: StudyDocument): string => {
  const lines: string[] = [`# ${doc.title}`, ''];
  doc.pages.forEach((page) => {
    lines.push(`## ${page.title}`, '');
    page.blocks.forEach((block) => {
      const text = stripHtml(block.text).trim();
      switch (block.type) {
        case 'heading1':
          lines.push(`# ${text}`);
          break;
        case 'heading2':
          lines.push(`## ${text}`);
          break;
        case 'heading3':
          lines.push(`### ${text}`);
          break;
        case 'bullet':
          lines.push(`- ${text}`);
          break;
        case 'numbered':
          lines.push(`1. ${text}`);
          break;
        case 'checklist':
          lines.push(`- [${block.checked ? 'x' : ' '}] ${text}`);
          break;
        case 'quote':
          lines.push(`> ${text}`);
          break;
        case 'code':
        case 'math':
          lines.push('```', block.text, '```');
          break;
        case 'callout':
          lines.push(`> **Note:** ${text}`);
          break;
        case 'divider':
          lines.push('---');
          break;
        case 'image':
          lines.push(`![${block.image?.alt ?? 'image'}](${block.image?.attachmentId ?? ''})`);
          break;
        case 'table': {
          const rows = block.table?.rows ?? [];
          if (rows.length) {
            lines.push(`| ${rows[0].map((cell) => stripHtml(cell)).join(' | ')} |`);
            lines.push(`| ${rows[0].map(() => '---').join(' | ')} |`);
            rows.slice(1).forEach((row) => {
              lines.push(`| ${row.map((cell) => stripHtml(cell)).join(' | ')} |`);
            });
          }
          break;
        }
        default:
          lines.push(text);
      }
      lines.push('');
    });
  });
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
};

export const docToPlainText = (doc: StudyDocument): string => {
  const lines: string[] = [doc.title, '='.repeat(doc.title.length), ''];
  doc.pages.forEach((page) => {
    lines.push(page.title, '-'.repeat(page.title.length), '');
    page.blocks.forEach((block) => {
      if (block.type === 'divider') {
        lines.push('—');
        return;
      }
      if (block.type === 'table') {
        (block.table?.rows ?? []).forEach((row) => {
          lines.push(row.map((cell) => stripHtml(cell)).join(' | '));
        });
        lines.push('');
        return;
      }
      const prefix = block.type === 'checklist' ? (block.checked ? '[x] ' : '[ ] ') : block.type === 'bullet' ? '• ' : '';
      const text = stripHtml(block.text).trim();
      if (text) lines.push(`${prefix}${text}`);
    });
    lines.push('');
  });
  return lines.join('\n');
};

const safeName = (value: string): string =>
  value.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() || 'note';

export interface ExportResult {
  ok: boolean;
  message: string;
}

const renderExportNode = async (html: string): Promise<HTMLDivElement> => {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-10000px';
  container.style.top = '0';
  container.style.width = '900px';
  container.style.background = '#F3F1EB';
  container.innerHTML = `<style>${EXPORT_CSS}</style><div class="document">${html}</div>`;
  document.body.appendChild(container);
  // give the browser a frame to lay the node out
  await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  return container;
};

export const exportDocument = async (
  doc: StudyDocument,
  format: ExportFormat,
): Promise<ExportResult> => {
  const base = safeName(doc.title);
  try {
    if (format === 'md') {
      const result = await saveFile(`${base}.md`, docToMarkdown(doc), [
        { name: 'Markdown', extensions: ['md'] },
      ]);
      return result.saved
        ? { ok: true, message: `Saved ${base}.md` }
        : { ok: false, message: result.error ?? 'Export cancelled' };
    }
    if (format === 'txt') {
      const result = await saveFile(`${base}.txt`, docToPlainText(doc), [
        { name: 'Text', extensions: ['txt'] },
      ]);
      return result.saved
        ? { ok: true, message: `Saved ${base}.txt` }
        : { ok: false, message: result.error ?? 'Export cancelled' };
    }
    if (format === 'html') {
      const html = await docToHtml(doc);
      const result = await saveFile(`${base}.html`, html, [{ name: 'HTML', extensions: ['html'] }]);
      return result.saved
        ? { ok: true, message: `Saved ${base}.html` }
        : { ok: false, message: result.error ?? 'Export cancelled' };
    }
    if (format === 'pdf') {
      const html = await docToHtml(doc);
      const bridge = desktop();
      if (bridge) {
        const result = await bridge.printToPdf(html, `${base}.pdf`);
        return result.saved
          ? { ok: true, message: `Saved ${base}.pdf` }
          : { ok: false, message: result.error ?? 'PDF export cancelled' };
      }
      const printWindow = window.open('', '_blank');
      if (!printWindow) return { ok: false, message: 'Allow pop-ups to print or export to PDF.' };
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => printWindow.print(), 350);
      return { ok: true, message: 'Opened the print dialog — choose “Save as PDF”.' };
    }
    if (format === 'png' || format === 'jpg') {
      const pages = await Promise.all(doc.pages.map((page, index) => pageToHtml(page, index)));
      const container = await renderExportNode(pages.join(''));
      try {
        const { toPng, toJpeg } = await import('html-to-image');
        const convert = format === 'png' ? toPng : toJpeg;
        const dataUrl = await convert(container, {
          backgroundColor: '#F3F1EB',
          pixelRatio: 2,
          quality: 0.94,
          width: 900,
        });
        const response = await fetch(dataUrl);
        const buffer = new Uint8Array(await response.arrayBuffer());
        const result = await saveFile(`${base}.${format}`, buffer, [
          { name: format.toUpperCase(), extensions: [format] },
        ]);
        return result.saved
          ? { ok: true, message: `Saved ${base}.${format}` }
          : { ok: false, message: result.error ?? 'Export cancelled' };
      } finally {
        container.remove();
      }
    }
    const info = EXPORT_FORMATS.find((item) => item.id === format);
    return { ok: false, message: `${info?.label ?? format} export is not available in this build.` };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'Export failed',
    };
  }
};
