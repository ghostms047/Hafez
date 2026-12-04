/**
 * Hafez — export pipeline.
 *
 * Exports are rendered from the actual canvas: node positions, sizes, text,
 * connectors and images are laid out exactly as they are on the board. Formats
 * that cannot be produced faithfully are marked unavailable instead of faked.
 */

import type { CanvasNode, CanvasState, NotePage, StudyDocument } from './types';
import {
  canvasBounds,
  canvasConnections,
  canvasFromBlocks,
  connectorGeometry,
  readableOrder,
} from './canvas';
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

export const EXPORT_FORMATS: ExportFormatInfo[] = [
  {
    id: 'pdf',
    label: 'PDF',
    extension: 'pdf',
    available: true,
    hint: 'Board layout via the desktop print engine',
  },
  { id: 'png', label: 'PNG image', extension: 'png', available: true, hint: 'The board as one image' },
  { id: 'jpg', label: 'JPG image', extension: 'jpg', available: true, hint: 'The board as one image' },
  { id: 'html', label: 'HTML', extension: 'html', available: true, hint: 'Interactive-free, positions preserved' },
  { id: 'md', label: 'Markdown', extension: 'md', available: true, hint: 'Reading order + connections' },
  { id: 'txt', label: 'Plain text', extension: 'txt', available: true, hint: 'Reading order + connections' },
  {
    id: 'docx',
    label: 'Word (.docx)',
    extension: 'docx',
    available: false,
    hint: 'Not available — a visual board cannot be represented truthfully',
  },
  {
    id: 'pptx',
    label: 'PowerPoint (.pptx)',
    extension: 'pptx',
    available: false,
    hint: 'Not available in this build',
  },
];

/* ------------------------------------------------------------------ */
/* Token resolution — exported files must not depend on app CSS        */
/* ------------------------------------------------------------------ */

const EXPORT_TOKENS: Record<string, string> = {
  'var(--bg-surface)': '#fbfaf6',
  'var(--bg-raised)': '#fefdfa',
  'var(--bg-inset)': '#eeece5',
  'var(--bg-app)': '#f2f0ea',
  'var(--paper)': '#fcfbf7',
  'var(--border)': '#ddd8cc',
  'var(--border-soft)': '#e6e1d6',
  'var(--border-strong)': '#c9c3b4',
  'var(--text)': '#2a2b27',
  'var(--text-soft)': '#55564e',
  'var(--text-muted)': '#7e7d72',
  'var(--accent)': '#366a5d',
  'var(--accent-soft)': '#e3ece7',
  'var(--accent-softer)': '#edf2ef',
  'var(--accent-text)': '#2b5b50',
  'var(--warning)': '#96702a',
  'var(--warning-soft)': '#f3ecdb',
  'var(--info)': '#3d6182',
  'var(--info-soft)': '#e4eaf1',
  'var(--danger)': '#a1483a',
  'var(--danger-soft)': '#f4e5e1',
};

const resolveColor = (value?: string): string | undefined =>
  value ? EXPORT_TOKENS[value] ?? value : undefined;

const resolveFont = (value?: string): string | undefined => {
  if (value === 'var(--font-ui)') return "'Segoe UI', 'Vazirmatn', Tahoma, system-ui, sans-serif";
  if (value === 'var(--font-reading)') return "Georgia, 'Vazirmatn', serif";
  if (value === 'var(--font-mono)') return "'Cascadia Code', Consolas, monospace";
  return value;
};

/* ------------------------------------------------------------------ */
/* Canvas rendering                                                    */
/* ------------------------------------------------------------------ */

export const EXPORT_CSS = `
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', 'Vazirmatn', Tahoma, system-ui, sans-serif; background: #F3F1EB; color: #2A2B28; margin: 0; padding: 28px; }
  .cvx-doc { margin: 0 auto; }
  .cvx-page { background: #FBFAF5; border: 1px solid #DDD8CD; border-radius: 10px; margin-bottom: 22px; overflow: hidden; }
  .cvx-page-head { display: flex; justify-content: space-between; gap: 12px; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: #7C7C72; padding: 12px 16px; border-bottom: 1px solid #E4DFD4; }
  .cvx-board { position: relative; }
  .cvx-node { position: absolute; border: 1px solid transparent; padding: 12px 14px; font-size: 14px; line-height: 1.55; overflow: hidden; }
  .cvx-node--text, .cvx-node--heading { padding: 2px 4px; border: none; }
  .cvx-node--heading { font-size: 26px; font-weight: 650; letter-spacing: -0.01em; }
  .cvx-node--image { padding: 0; overflow: hidden; border-color: #ddd8cc; background: #f4f2ec; }
  .cvx-node--image img { width: 100%; height: 100%; object-fit: contain; display: block; }
  .cvx-node--shape { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  .cvx-label { display: block; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; font-weight: 600; color: #7e7d72; margin-bottom: 6px; }
  .cvx-text p { margin: 0 0 6px; }
  .cvx-text p:last-child { margin-bottom: 0; }
  .cvx-text ul, .cvx-text ol { margin: 4px 0; padding-left: 18px; }
  .cvx-text strong { font-weight: 650; }
  .cvx-checks { list-style: none; margin: 0; padding: 0; }
  .cvx-checks li { display: flex; gap: 8px; margin: 3px 0; }
  .cvx-checks li.is-done { color: #7e7d72; text-decoration: line-through; }
  .cvx-wire-label { position: absolute; transform: translate(-50%, -50%); background: #FBFAF5; padding: 1px 6px; border: 1px solid #E4DFD4; border-radius: 5px; font-size: 11px; color: #55564e; white-space: nowrap; }
  .cvx-table { border-collapse: collapse; width: 100%; font-size: 12.5px; }
  .cvx-table th, .cvx-table td { border: 1px solid #ddd8cc; padding: 5px 7px; text-align: left; vertical-align: top; }
  .cvx-table th { background: #efece4; }
  .cvx-list { margin: 4px 0; padding-left: 18px; }
  .cvx-image { background: #F3F1EB; padding: 24px; }
  .cvx-image-head { font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: #7C7C72; margin: 0 0 8px; }
  .cvx-image-board { position: relative; background: #FBFAF5; border: 1px solid #DDD8CD; border-radius: 10px; overflow: hidden; margin-bottom: 18px; }
  .muted { color: #8A887E; }
  @page { size: A4 landscape; margin: 10mm; }
  @media print {
    body { background: #fff; padding: 0; }
    .cvx-page { border: none; border-radius: 0; box-shadow: none; break-after: page; }
    .cvx-page:last-child { break-after: auto; }
  }
`;

const shapeStyle = (node: CanvasNode): string[] => {
  const shape = node.style?.shape ?? 'rounded';
  if (node.kind !== 'shape') return [];
  if (shape === 'diamond') return ['clip-path:polygon(50% 0, 100% 50%, 50% 100%, 0 50%)'];
  if (shape === 'triangle') return ['clip-path:polygon(50% 0, 100% 100%, 0 100%)'];
  if (shape === 'ellipse') return ['border-radius:50%'];
  if (shape === 'rectangle') return ['border-radius:2px'];
  return [];
};

const nodeInnerHtml = async (node: CanvasNode): Promise<string> => {
  if (node.kind === 'image') {
    const src = node.image?.attachmentId ? await assetDataUrl(node.image.attachmentId) : null;
    return src
      ? `<img src="${src}" alt="${escapeHtml(node.image?.alt ?? '')}" />`
      : `<p class="muted">[image unavailable]</p>`;
  }
  if (node.kind === 'checklist') {
    const label = node.label ? `<span class="cvx-label">${escapeHtml(node.label)}</span>` : '';
    const items = (node.items ?? [])
      .map(
        (item) =>
          `<li class="${item.done ? 'is-done' : ''}"><span>${item.done ? '☑' : '☐'}</span> ${escapeHtml(item.text)}</li>`,
      )
      .join('');
    return `${label}<ul class="cvx-checks">${items}</ul>`;
  }
  const label = node.label ? `<span class="cvx-label">${escapeHtml(node.label)}</span>` : '';
  const text = node.text ? `<div class="cvx-text">${node.text}</div>` : '';
  return label + text;
};

const nodeToHtml = async (
  node: CanvasNode,
  bounds: { x: number; y: number },
): Promise<string> => {
  const style = node.style ?? {};
  const plain = node.kind === 'heading' || node.kind === 'text';
  const css: string[] = [
    `left:${Math.round(node.x - bounds.x)}px`,
    `top:${Math.round(node.y - bounds.y)}px`,
    `width:${Math.round(node.width)}px`,
    `height:${Math.round(node.height)}px`,
    `z-index:${node.z}`,
  ];
  if (style.fontSize) css.push(`font-size:${style.fontSize}px`);
  if (style.fontWeight) css.push(`font-weight:${style.fontWeight}`);
  const font = resolveFont(style.fontFamily);
  if (font) css.push(`font-family:${font}`);
  if (style.align) css.push(`text-align:${style.align}`);
  const color = resolveColor(style.color);
  if (color) css.push(`color:${color}`);
  if (!plain) {
    const fill = resolveColor(style.fill);
    if (fill) css.push(`background:${fill}`);
    const border = resolveColor(style.border);
    if (border) css.push(`border-color:${border}`);
    if (style.radius !== undefined) css.push(`border-radius:${style.radius}px`);
    if (style.dashed) css.push('border-style:dashed');
  }
  css.push(...shapeStyle(node));
  const inner = await nodeInnerHtml(node);
  return `<div class="cvx-node cvx-node--${node.kind}" style="${css.join(';')}">${inner}</div>`;
};

interface BoardSheet {
  title: string;
  inner: string;
  width: number;
  height: number;
}

const boardSheet = async (page: NotePage): Promise<BoardSheet> => {
  const canvas: CanvasState = page.canvas ?? canvasFromBlocks(page);
  const bounds = canvasBounds(canvas, 40);
  const width = Math.max(320, Math.round(bounds.width));
  const height = Math.max(220, Math.round(bounds.height));

  const wires = canvas.connectors
    .map((connector) => {
      const geometry = connectorGeometry(canvas, connector);
      if (!geometry) return '';
      const color =
        connector.color && connector.color !== 'accent' && connector.color !== 'muted'
          ? resolveColor(connector.color) ?? '#366a5d'
          : connector.color === 'muted'
            ? '#7e7d72'
            : '#366a5d';
      const dash = connector.dashed ? ' stroke-dasharray="6 5"' : '';
      const head = connector.arrow !== 'none' ? `<path d="${geometry.arrowEnd}" fill="${color}" />` : '';
      const headStart = connector.arrow === 'both' ? `<path d="${geometry.arrowStart}" fill="${color}" />` : '';
      return `<path d="${geometry.path}" fill="none" stroke="${color}" stroke-width="1.6"${dash} />${head}${headStart}`;
    })
    .join('');

  const labels = canvas.connectors
    .map((connector) => {
      if (!connector.label) return '';
      const geometry = connectorGeometry(canvas, connector);
      if (!geometry) return '';
      return `<span class="cvx-wire-label" style="left:${Math.round(geometry.mid.x - bounds.x)}px;top:${Math.round(
        geometry.mid.y - bounds.y,
      )}px">${escapeHtml(connector.label)}</span>`;
    })
    .join('');

  const nodes = await Promise.all(canvas.nodes.map((node) => nodeToHtml(node, bounds)));

  return {
    title: page.title,
    inner: `<div class="cvx-board" style="width:${width}px;height:${height}px">${
      wires
        ? `<svg width="${width}" height="${height}" style="position:absolute;left:0;top:0;overflow:visible"><g transform="translate(${-bounds.x} ${-bounds.y})">${wires}</g></svg>`
        : ''
    }${labels}${nodes.join('')}</div>`,
    width,
    height,
  };
};

/* ------------------------------------------------------------------ */
/* Text formats                                                        */
/* ------------------------------------------------------------------ */

const nodeTextLines = (node: CanvasNode): string[] => {
  if (node.kind === 'checklist') {
    return (node.items ?? []).map((item) => `- [${item.done ? 'x' : ' '}] ${item.text}`);
  }
  if (node.kind === 'formula') return ['```', node.text, '```'];
  if (node.kind === 'image') return [`![${node.image?.alt ?? 'image'}](image)`];
  const text = stripHtml(node.text).trim();
  if (!text) return [];
  const label = node.label ? `**${node.label}** ` : '';
  if (node.kind === 'heading') return [`### ${text}`];
  return text
    .split(/\n+/)
    .flatMap((line) => (line.trim() ? [`${label}${line.trim()}`] : []));
};

export const docToMarkdown = (doc: StudyDocument): string => {
  const lines: string[] = [`# ${doc.title}`, ''];
  doc.pages.forEach((page) => {
    const canvas = page.canvas ?? canvasFromBlocks(page);
    lines.push(`## ${page.title}`, '');
    readableOrder(canvas.nodes).forEach((node) => {
      lines.push(...nodeTextLines(node), '');
    });
    const connections = canvasConnections(canvas);
    if (connections.length) {
      lines.push('**Connections**');
      connections.forEach((connection) => {
        lines.push(
          `- ${connection.from} → ${connection.to}${connection.label ? ` (${connection.label})` : ''}`,
        );
      });
      lines.push('');
    }
  });
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
};

export const docToPlainText = (doc: StudyDocument): string => {
  const lines: string[] = [doc.title, '='.repeat(doc.title.length), ''];
  doc.pages.forEach((page) => {
    const canvas = page.canvas ?? canvasFromBlocks(page);
    lines.push(page.title, '-'.repeat(page.title.length), '');
    readableOrder(canvas.nodes).forEach((node) => {
      const text = stripHtml(node.text).trim();
      if (node.kind === 'image') {
        lines.push(`[image: ${node.image?.alt || 'untitled'}]`, '');
        return;
      }
      (node.items ?? []).forEach((item) => {
        lines.push(`${item.done ? '[x]' : '[ ]'} ${item.text}`);
      });
      if (text) lines.push(node.label ? `${node.label}: ${text}` : text);
      if (text || (node.items ?? []).length) lines.push('');
    });
    const connections = canvasConnections(canvas);
    if (connections.length) {
      lines.push('Connections:');
      connections.forEach((connection) => {
        lines.push(
          `  ${connection.from} -> ${connection.to}${connection.label ? ` (${connection.label})` : ''}`,
        );
      });
      lines.push('');
    }
  });
  return lines.join('\n');
};

/* ------------------------------------------------------------------ */
/* HTML / PDF / images                                                 */
/* ------------------------------------------------------------------ */

export const docToHtml = async (doc: StudyDocument): Promise<string> => {
  const sheets = await Promise.all(doc.pages.map((page) => boardSheet(page)));
  const maxWidth = Math.max(...sheets.map((sheet) => sheet.width), 320);
  const sections = sheets
    .map(
      (sheet, index) => `<section class="cvx-page" style="width:${maxWidth}px"><header class="cvx-page-head"><span>${escapeHtml(
        sheet.title,
      )}</span><span>Board ${index + 1}</span></header>${sheet.inner}</section>`,
    )
    .join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><title>${escapeHtml(doc.title)}</title><style>${EXPORT_CSS}</style></head>
<body><main class="cvx-doc" style="width:${maxWidth}px">${sections}</main></body></html>`;
};

/** Print layout: each board is scaled down to fit one page width. */
const docToPrintHtml = async (doc: StudyDocument): Promise<string> => {
  const sheets = await Promise.all(doc.pages.map((page) => boardSheet(page)));
  const maxWidth = Math.max(...sheets.map((sheet) => sheet.width), 320);
  const scale = Math.min(1, 1040 / maxWidth);
  const sections = sheets
    .map((sheet, index) => {
      const scaledWidth = Math.round(sheet.width * scale);
      const scaledHeight = Math.round(sheet.height * scale);
      return `<section class="cvx-page" style="width:${scaledWidth + 2}px"><header class="cvx-page-head"><span>${escapeHtml(
        sheet.title,
      )}</span><span>Board ${index + 1}</span></header><div style="width:${scaledWidth}px;height:${scaledHeight}px;overflow:hidden"><div style="transform:scale(${scale});transform-origin:top left">${
        sheet.inner
      }</div></div></section>`;
    })
    .join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><title>${escapeHtml(doc.title)}</title><style>${EXPORT_CSS}</style></head>
<body><main class="cvx-doc" style="width:${Math.round(maxWidth * scale) + 2}px">${sections}</main></body></html>`;
};

const docToImageMarkup = async (
  doc: StudyDocument,
): Promise<{ html: string; width: number; height: number }> => {
  const sheets = await Promise.all(doc.pages.map((page) => boardSheet(page)));
  const maxWidth = Math.max(...sheets.map((sheet) => sheet.width), 320);
  const parts: string[] = [];
  sheets.forEach((sheet) => {
    parts.push(
      `<p class="cvx-image-head">${escapeHtml(doc.title)} · ${escapeHtml(sheet.title)}</p>`,
      `<div class="cvx-image-board" style="width:${sheet.width}px;height:${sheet.height}px">${sheet.inner}</div>`,
    );
  });
  const width = maxWidth + 48;
  const height = sheets.reduce((sum, sheet) => sum + sheet.height + 52, 24);
  return { html: parts.join(''), width, height };
};

const safeName = (value: string): string =>
  value.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() || 'board';

export interface ExportResult {
  ok: boolean;
  message: string;
}

const renderExportNode = async (
  html: string,
  width: number,
  height: number,
): Promise<HTMLDivElement> => {
  // The node must stay inside the viewport: html-to-image captures off-screen
  // nodes as blank images. It sits behind the app for the few frames it exists.
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '0';
  container.style.top = '0';
  container.style.zIndex = '-1';
  container.style.pointerEvents = 'none';
  container.style.width = `${width}px`;
  container.style.height = `${height}px`;
  container.style.overflow = 'hidden';
  container.style.background = '#F3F1EB';
  container.className = 'cvx-image';
  container.innerHTML = `<style>${EXPORT_CSS}</style>${html}`;
  document.body.appendChild(container);
  await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  await new Promise((resolve) => setTimeout(resolve, 30));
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
      const html = await docToPrintHtml(doc);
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
      const { html, width, height } = await docToImageMarkup(doc);
      const container = await renderExportNode(html, width, height);
      try {
        const { toPng, toJpeg } = await import('html-to-image');
        const convert = format === 'png' ? toPng : toJpeg;
        const dataUrl = await convert(container, {
          backgroundColor: '#F3F1EB',
          pixelRatio: 2,
          quality: 0.94,
          width,
          height,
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
