import JSZip from 'jszip';
import type { BlockNode, DocumentChapter, DocumentFormat, DocumentRecord } from '../types';
import {
  computeContentHash,
  detectFormat,
  estimatePageCount,
  estimateRemainingMinutes,
  extractTextFromRtf,
  getViewModeForFormat,
  makeBlockId,
  parseCsvToTable,
  parseMarkdownToChapters,
  parsePlainTextToChapters,
  stripHtmlToText,
} from './formatLogic';
import { extractMobiContent, extractReadableStringsFallback } from './mobiParser';
import { cleanGlyphs } from './scribdParser';

const MAX_IMPORT_BYTES = 25 * 1024 * 1024;

function normalizeTitleFromFile(fileName: string): string {
  const base = fileName.split('/').pop() ?? fileName;
  return base
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Untitled Document';
}

function htmlStringToBlocks(html: string, chapterIdx: number): BlockNode[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  doc
    .querySelectorAll('script, style, noscript, iframe, object, embed, .mw-editsection, .noprint, .ws-noexport')
    .forEach((el) => el.remove());

  const blocks: BlockNode[] = [];
  const pushText = (type: BlockNode['type'], text: string, level?: number) => {
    const cleaned = cleanGlyphs(text.replace(/\s+/g, ' '));
    if (!cleaned) return;
    blocks.push({
      id: makeBlockId(chapterIdx, blocks.length),
      type,
      level,
      text: cleaned,
    });
  };

  const walk = (node: Node) => {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (/^h[1-6]$/.test(tag)) {
      pushText('heading', el.textContent ?? '', Number(tag[1]));
      return;
    }
    if (tag === 'blockquote') {
      pushText('blockquote', el.textContent ?? '');
      return;
    }
    if (tag === 'pre') {
      const codeText = (el.textContent ?? '').trim();
      if (codeText) {
        blocks.push({
          id: makeBlockId(chapterIdx, blocks.length),
          type: 'code',
          text: codeText,
        });
      }
      return;
    }
    if (tag === 'li') {
      pushText('list_item', el.textContent ?? '');
      return;
    }
    if (tag === 'hr') {
      blocks.push({ id: makeBlockId(chapterIdx, blocks.length), type: 'divider', text: '' });
      return;
    }
    if (tag === 'p') {
      pushText('paragraph', el.textContent ?? '');
      return;
    }
    if (tag === 'tr') {
      const cells = Array.from(el.querySelectorAll('th, td'))
        .map((c) => (c.textContent ?? '').trim())
        .filter(Boolean);
      if (cells.length > 0) pushText('paragraph', cells.join('  ·  '));
      return;
    }

    const childElements = Array.from(el.children);
    if (childElements.length === 0) {
      pushText('paragraph', el.textContent ?? '');
    } else {
      for (const child of el.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
          const text = (child.textContent ?? '').trim();
          if (text.length > 2) pushText('paragraph', text);
        } else {
          walk(child);
        }
      }
    }
  };

  walk(doc.body);
  const bodyFallback = stripHtmlToText(doc.body?.innerHTML ?? '').trim();
  if (blocks.length > 0) return blocks;
  return bodyFallback
    ? [{ id: makeBlockId(chapterIdx, 0), type: 'paragraph', text: bodyFallback }]
    : [];
}

function resolveZipPath(baseDir: string, href: string): string {
  const cleanHref = href.split('#')[0].split('?')[0];
  if (cleanHref.startsWith('/')) return cleanHref.slice(1);
  const stack = baseDir ? baseDir.split('/').filter(Boolean) : [];
  for (const part of cleanHref.split('/')) {
    if (part === '..') stack.pop();
    else if (part && part !== '.') stack.push(part);
  }
  return stack.join('/');
}

async function parseEpubBuffer(
  buffer: ArrayBuffer,
  fallbackTitle: string
): Promise<{ title: string; author: string; description?: string; chapters: DocumentChapter[]; coverDataUrl?: string }> {
  const zip = await JSZip.loadAsync(buffer);
  const containerFile = zip.file('META-INF/container.xml');
  let opfPath = '';

  if (containerFile) {
    const containerXml = await containerFile.async('text');
    const doc = new DOMParser().parseFromString(containerXml, 'application/xml');
    opfPath = doc.querySelector('rootfile')?.getAttribute('full-path') ?? '';
  }

  if (!opfPath) {
    const found = Object.keys(zip.files).find((k) => k.toLowerCase().endsWith('.opf'));
    opfPath = found ?? '';
  }

  let title = fallbackTitle;
  let author = 'Unknown Author';
  let description = '';
  const chapters: DocumentChapter[] = [];
  let coverDataUrl: string | undefined;

  if (opfPath && zip.file(opfPath)) {
    const opfXml = await zip.file(opfPath)!.async('text');
    const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';
    const opfDoc = new DOMParser().parseFromString(opfXml, 'application/xml');

    const titleEl = opfDoc.getElementsByTagName('dc:title')[0] ?? opfDoc.querySelector('title');
    if (titleEl?.textContent?.trim()) title = titleEl.textContent.trim();

    const creatorEl = opfDoc.getElementsByTagName('dc:creator')[0] ?? opfDoc.querySelector('creator');
    if (creatorEl?.textContent?.trim()) author = creatorEl.textContent.trim();

    const descEl = opfDoc.getElementsByTagName('dc:description')[0] ?? opfDoc.querySelector('description');
    if (descEl?.textContent?.trim()) description = stripHtmlToText(descEl.textContent);

    const manifest = new Map<string, { href: string; mediaType: string; properties: string }>();
    opfDoc.querySelectorAll('manifest > item').forEach((item) => {
      const id = item.getAttribute('id') ?? '';
      const href = item.getAttribute('href') ?? '';
      const mediaType = item.getAttribute('media-type') ?? '';
      const properties = item.getAttribute('properties') ?? '';
      if (id && href) manifest.set(id, { href, mediaType, properties });
    });

    // Optional cover extraction
    let coverHref = '';
    for (const item of manifest.values()) {
      if (item.properties.includes('cover-image') || /cover/i.test(item.href)) {
        if (item.mediaType.startsWith('image/')) {
          coverHref = resolveZipPath(opfDir, item.href);
          break;
        }
      }
    }
    if (coverHref && zip.file(coverHref)) {
      const base64 = await zip.file(coverHref)!.async('base64');
      const mime = coverHref.endsWith('.png') ? 'image/png' : 'image/jpeg';
      coverDataUrl = `data:${mime};base64,${base64}`;
    }

    const spineIds = Array.from(opfDoc.querySelectorAll('spine > itemref'))
      .map((el) => el.getAttribute('idref') ?? '')
      .filter(Boolean);

    for (const idref of spineIds) {
      const item = manifest.get(idref);
      if (!item) continue;
      const fullPath = resolveZipPath(opfDir, item.href);
      const entry = zip.file(fullPath) ?? zip.file(decodeURIComponent(fullPath));
      if (!entry) continue;
      const html = await entry.async('text');
      const blocks = htmlStringToBlocks(html, chapters.length);
      if (blocks.length === 0) continue;
      const totalChars = blocks.reduce((sum, b) => sum + b.text.length, 0);
      const combined = blocks.map((b) => b.text).join(' ').trim();
      const isStubCover =
        totalChars < 60 &&
        (/cover|titlepage/i.test(item.href) || /^["']?(cover|title page)["']?$/i.test(combined));
      if (isStubCover) continue;
      const firstHeading = blocks.find((b) => b.type === 'heading')?.text;
      const chTitle = firstHeading || `Chapter ${chapters.length + 1}`;
      chapters.push({
        id: `ch-${chapters.length}`,
        title: chTitle.slice(0, 80),
        blocks,
      });
    }
  }

  // Fallback: scan XHTML/HTML files if OPF missing
  if (chapters.length === 0) {
    const htmlKeys = Object.keys(zip.files)
      .filter((k) => /\.(xhtml|html|htm)$/i.test(k) && !zip.files[k].dir)
      .sort();
    for (const key of htmlKeys) {
      const html = await zip.file(key)!.async('text');
      const blocks = htmlStringToBlocks(html, chapters.length);
      if (blocks.length === 0) continue;
      const firstHeading = blocks.find((b) => b.type === 'heading')?.text;
      chapters.push({
        id: `ch-${chapters.length}`,
        title: firstHeading || `Section ${chapters.length + 1}`,
        blocks,
      });
    }
  }

  return {
    title,
    author,
    description: description || undefined,
    chapters: chapters.length > 0 ? chapters : parsePlainTextToChapters('This EPUB contained no readable text sections.', title),
    coverDataUrl,
  };
}

async function parseDocxBuffer(buffer: ArrayBuffer, fallbackTitle: string): Promise<DocumentChapter[]> {
  const zip = await JSZip.loadAsync(buffer);
  const docXml = zip.file('word/document.xml');
  if (!docXml) {
    return parsePlainTextToChapters('Unable to locate document body inside DOCX archive.', fallbackTitle);
  }
  const xmlText = await docXml.async('text');
  const xml = new DOMParser().parseFromString(xmlText, 'application/xml');
  const paragraphs = Array.from(xml.getElementsByTagName('w:p'));
  const textBlocks: BlockNode[] = [];

  for (const p of paragraphs) {
    const runs = Array.from(p.getElementsByTagName('w:t')).map((t) => t.textContent ?? '').join('');
    const trimmed = runs.trim();
    if (!trimmed) continue;
    const styleEl = p.getElementsByTagName('w:pStyle')[0];
    const styleVal = styleEl?.getAttribute('w:val') ?? '';
    const isHeading = /heading|title/i.test(styleVal);
    textBlocks.push({
      id: makeBlockId(0, textBlocks.length),
      type: isHeading ? 'heading' : 'paragraph',
      level: isHeading ? 2 : undefined,
      text: trimmed,
    });
  }

  return [
    {
      id: 'ch-0',
      title: fallbackTitle,
      blocks: textBlocks.length > 0 ? textBlocks : [{ id: makeBlockId(0, 0), type: 'paragraph', text: '(Empty DOCX document)' }],
    },
  ];
}

async function parseOdtBuffer(buffer: ArrayBuffer, fallbackTitle: string): Promise<DocumentChapter[]> {
  const zip = await JSZip.loadAsync(buffer);
  const contentFile = zip.file('content.xml');
  if (!contentFile) {
    return parsePlainTextToChapters('Unable to locate content.xml inside ODT archive.', fallbackTitle);
  }
  const xmlText = await contentFile.async('text');
  const xml = new DOMParser().parseFromString(xmlText, 'application/xml');
  const blocks: BlockNode[] = [];
  const nodes = xml.querySelectorAll('h, p');
  nodes.forEach((node) => {
    const text = (node.textContent ?? '').trim();
    if (!text) return;
    blocks.push({
      id: makeBlockId(0, blocks.length),
      type: node.tagName.endsWith('h') ? 'heading' : 'paragraph',
      level: node.tagName.endsWith('h') ? 2 : undefined,
      text,
    });
  });
  return [{ id: 'ch-0', title: fallbackTitle, blocks: blocks.length ? blocks : [{ id: 'ch0-b0', type: 'paragraph', text: '(Empty ODT document)' }] }];
}

async function parseCbzBuffer(buffer: ArrayBuffer): Promise<string[]> {
  const zip = await JSZip.loadAsync(buffer);
  const imageKeys = Object.keys(zip.files)
    .filter((k) => /\.(jpe?g|png|webp|gif)$/i.test(k) && !zip.files[k].dir && !k.startsWith('__MACOSX'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const pages: string[] = [];
  for (const key of imageKeys.slice(0, 60)) {
    const base64 = await zip.file(key)!.async('base64');
    const ext = key.split('.').pop()?.toLowerCase() ?? 'jpeg';
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg';
    pages.push(`data:${mime};base64,${base64}`);
  }
  return pages;
}

function parseFb2Text(xmlText: string, fallbackTitle: string): { title: string; author: string; chapters: DocumentChapter[] } {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const title = doc.querySelector('book-title')?.textContent?.trim() || fallbackTitle;
  const first = doc.querySelector('author first-name')?.textContent?.trim() ?? '';
  const last = doc.querySelector('author last-name')?.textContent?.trim() ?? '';
  const author = [first, last].filter(Boolean).join(' ') || 'Unknown Author';

  const sections = Array.from(doc.querySelectorAll('body > section'));
  const chapters: DocumentChapter[] = [];
  if (sections.length > 0) {
    sections.forEach((sec, ci) => {
      const chTitle = sec.querySelector(':scope > title')?.textContent?.trim() || `Chapter ${ci + 1}`;
      const blocks: BlockNode[] = [];
      sec.querySelectorAll('p, subtitle').forEach((el) => {
        const text = (el.textContent ?? '').trim();
        if (!text) return;
        blocks.push({
          id: makeBlockId(ci, blocks.length),
          type: el.tagName === 'subtitle' ? 'heading' : 'paragraph',
          level: el.tagName === 'subtitle' ? 3 : undefined,
          text,
        });
      });
      if (blocks.length > 0) {
        chapters.push({ id: `ch-${ci}`, title: chTitle, blocks });
      }
    });
  }
  return {
    title,
    author,
    chapters: chapters.length > 0 ? chapters : parsePlainTextToChapters(doc.body?.textContent ?? xmlText, title),
  };
}

export interface ParsedDocumentResult {
  doc: DocumentRecord;
  binaryBlob?: ArrayBuffer;
}

export async function parseImportedFile(file: File, sourceUrl?: string): Promise<ParsedDocumentResult> {
  if (file.size > MAX_IMPORT_BYTES) {
    throw new Error(`"${file.name}" exceeds the 25 MB browser import limit.`);
  }
  const format = detectFormat(file.name, file.type);
  const buffer = await file.arrayBuffer();
  return parseBufferAsDocument(buffer, file.name, format, file.type, sourceUrl);
}

export async function parseBufferAsDocument(
  buffer: ArrayBuffer,
  fileName: string,
  format: DocumentFormat,
  mimeType = '',
  sourceUrl?: string
): Promise<ParsedDocumentResult> {
  const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const fallbackTitle = normalizeTitleFromFile(fileName);
  const viewMode = getViewModeForFormat(format);
  const decoder = new TextDecoder('utf-8');

  let title = fallbackTitle;
  let author = sourceUrl ? 'Web Document' : 'Imported File';
  let description: string | undefined;
  let chapters: DocumentChapter[] = [];
  let rawText: string | undefined;
  let tableData: string[][] | undefined;
  let comicPages: string[] | undefined;
  let coverUrl: string | undefined;
  let binaryBlob: ArrayBuffer | undefined;
  let pageCount = 1;
  let isEditable = false;

  if (format === 'EPUB') {
    const parsed = await parseEpubBuffer(buffer, fallbackTitle);
    title = parsed.title;
    author = parsed.author;
    description = parsed.description;
    chapters = parsed.chapters;
    coverUrl = parsed.coverDataUrl;
    pageCount = estimatePageCount(chapters);
    binaryBlob = buffer;
  } else if (format === 'PDF') {
    binaryBlob = buffer;
    author = sourceUrl ? 'PDF Document' : 'PDF';
    try {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url
      ).toString();
      const task = pdfjs.getDocument({ data: buffer.slice(0) });
      const pdfDoc = await task.promise;
      pageCount = pdfDoc.numPages;
      const meta = await pdfDoc.getMetadata().catch(() => null);
      const info = (meta?.info ?? {}) as Record<string, unknown>;
      if (typeof info.Title === 'string' && info.Title.trim()) title = info.Title.trim();
      if (typeof info.Author === 'string' && info.Author.trim()) author = info.Author.trim();

      const extractedTextParts: string[] = [];
      const limitPages = Math.min(pageCount, 150);
      for (let p = 1; p <= limitPages; p++) {
        const page = await pdfDoc.getPage(p);
        const content = await page.getTextContent();
        let lastY: number | null = null;
        let lineBuf = '';
        const paraLines: string[] = [];

        for (const item of content.items) {
          if (!('str' in item)) continue;
          const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
            if (lineBuf.trim()) paraLines.push(lineBuf.trim());
            lineBuf = item.str;
            if (Math.abs(y - lastY) > 18) paraLines.push('');
          } else {
            lineBuf += (lineBuf && item.str && !lineBuf.endsWith(' ') && !item.str.startsWith(' ') ? ' ' : '') + item.str;
          }
          lastY = y;
        }
        if (lineBuf.trim()) paraLines.push(lineBuf.trim());

        const pageText = paraLines
          .join('\n')
          .replace(/([a-z])-\n([a-z])/g, '$1$2')
          .replace(/([^\n])\n([^\n])/g, '$1 $2')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
        if (pageText) extractedTextParts.push(pageText);
      }

      const fullText = extractedTextParts.join('\n\n').trim();
      if (fullText) {
        rawText = fullText;
        chapters = parsePlainTextToChapters(fullText, title);
        pageCount = estimatePageCount(chapters);
      } else {
        chapters = [
          {
            id: 'ch-0',
            title,
            blocks: [
              {
                id: 'ch0-b0',
                type: 'paragraph',
                text: 'This PDF appears to contain scanned images without an embedded text layer. Export or run OCR to convert it to reflowable free-flow text.',
              },
            ],
          },
        ];
      }
      await task.destroy();
    } catch {
      const fallback = extractReadableStringsFallback(buffer);
      chapters = parsePlainTextToChapters(
        fallback || 'Unable to extract free-flow text from this PDF file.',
        title
      );
      pageCount = estimatePageCount(chapters);
    }
  } else if (format === 'MOBI' || format === 'AZW' || format === 'AZW3') {
    const parsedMobi = extractMobiContent(buffer);
    if (parsedMobi.title) title = parsedMobi.title;
    author = `${format} Book`;
    rawText = parsedMobi.text;
    chapters = parsePlainTextToChapters(
      parsedMobi.text || `Unable to extract readable text from this ${format} file.`,
      title
    );
    pageCount = estimatePageCount(chapters);
  } else if (format === 'DOCX') {
    chapters = await parseDocxBuffer(buffer, fallbackTitle);
    pageCount = estimatePageCount(chapters);
    binaryBlob = buffer;
  } else if (format === 'ODT') {
    chapters = await parseOdtBuffer(buffer, fallbackTitle);
    pageCount = estimatePageCount(chapters);
    binaryBlob = buffer;
  } else if (format === 'CBZ') {
    comicPages = await parseCbzBuffer(buffer);
    pageCount = Math.max(1, comicPages.length);
    if (comicPages.length > 0) coverUrl = comicPages[0];
    chapters = [
      {
        id: 'ch-0',
        title: fallbackTitle,
        blocks: [{ id: 'ch0-b0', type: 'paragraph', text: `${comicPages.length} comic pages extracted locally.` }],
      },
    ];
  } else if (format === 'FB2') {
    const text = decoder.decode(buffer);
    const parsed = parseFb2Text(text, fallbackTitle);
    title = parsed.title;
    author = parsed.author;
    chapters = parsed.chapters;
    pageCount = estimatePageCount(chapters);
  } else if (format === 'HTML') {
    const html = decoder.decode(buffer);
    const dom = new DOMParser().parseFromString(html, 'text/html');
    const htmlTitle = cleanGlyphs(dom.querySelector('title')?.textContent ?? '');
    if (htmlTitle) title = htmlTitle;
    const authorMeta = cleanGlyphs(dom.querySelector('meta[name="author"]')?.getAttribute('content') ?? '');
    if (authorMeta) author = authorMeta;
    const blocks = htmlStringToBlocks(html, 0);
    chapters = [{ id: 'ch-0', title, blocks }];
    rawText = stripHtmlToText(html);
    pageCount = estimatePageCount(chapters);
    isEditable = true;
  } else if (format === 'MD') {
    rawText = decoder.decode(buffer);
    chapters = parseMarkdownToChapters(rawText, fallbackTitle);
    pageCount = estimatePageCount(chapters);
    isEditable = true;
  } else if (format === 'RTF') {
    const rtf = decoder.decode(buffer);
    rawText = extractTextFromRtf(rtf);
    chapters = parsePlainTextToChapters(rawText, fallbackTitle);
    pageCount = estimatePageCount(chapters);
    isEditable = true;
  } else if (format === 'CSV') {
    rawText = decoder.decode(buffer);
    tableData = parseCsvToTable(rawText);
    const summaryLines = tableData
      .slice(0, 40)
      .map((row) => row.join(' · '))
      .join('\n\n');
    chapters = parsePlainTextToChapters(summaryLines, fallbackTitle);
    pageCount = Math.max(1, Math.ceil(tableData.length / 25));
  } else if (format === 'JSON') {
    rawText = decoder.decode(buffer);
    try {
      const formatted = JSON.stringify(JSON.parse(rawText), null, 2);
      rawText = formatted;
    } catch {
      // Keep raw JSON text
    }
    chapters = [
      {
        id: 'ch-0',
        title: fallbackTitle,
        blocks: [{ id: 'ch0-b0', type: 'code', text: rawText }],
      },
    ];
    pageCount = Math.max(1, Math.ceil(rawText.split('\n').length / 40));
    isEditable = true;
  } else if (format === 'XML') {
    rawText = decoder.decode(buffer);
    chapters = [
      {
        id: 'ch-0',
        title: fallbackTitle,
        blocks: [{ id: 'ch0-b0', type: 'code', text: rawText }],
      },
    ];
    pageCount = Math.max(1, Math.ceil(rawText.split('\n').length / 40));
    isEditable = true;
  } else if (format === 'TXT') {
    rawText = decoder.decode(buffer);
    chapters = parsePlainTextToChapters(rawText, fallbackTitle);
    pageCount = estimatePageCount(chapters);
    isEditable = true;
  } else {
    // Legacy DOC / PPT / PPTX / XLS / XLSX / CBR: extract readable free-flow text runs
    binaryBlob = buffer;
    const extracted = extractReadableStringsFallback(buffer);
    if (extracted && extracted.length > 40) {
      rawText = extracted;
      chapters = parsePlainTextToChapters(extracted, fallbackTitle);
    } else {
      chapters = [
        {
          id: 'ch-0',
          title: fallbackTitle,
          blocks: [
            {
              id: 'ch0-b0',
              type: 'paragraph',
              text: `Opened ${format} document in reflowable mode. No plain-text runs were detected in this binary container.`,
            },
          ],
        },
      ];
    }
    pageCount = estimatePageCount(chapters);
  }

  const hashInput =
    rawText ??
    chapters.map((c) => c.blocks.map((b) => b.text).join(' ')).join(' ').slice(0, 4000) +
      buffer.byteLength;

  const doc: DocumentRecord = {
    id,
    title,
    author,
    format,
    viewMode,
    sizeBytes: buffer.byteLength,
    pageCount,
    currentPage: 1,
    currentChapterIndex: 0,
    progress: 0,
    addedAt: Date.now(),
    lastOpenedAt: Date.now(),
    favorite: false,
    collectionIds: [],
    coverUrl,
    coverTone: pickToneForFormat(format),
    description,
    sourceUrl,
    fileName,
    contentHash: computeContentHash(hashInput),
    deletedAt: null,
    chapters,
    rawText,
    tableData,
    hasBinaryBlob: Boolean(binaryBlob),
    comicPages,
    estimatedMinutes: estimateRemainingMinutes({ pageCount, currentPage: 1, chapters }),
    isEditable,
  };

  return { doc, binaryBlob };
}

function pickToneForFormat(format: DocumentFormat): string {
  switch (format) {
    case 'EPUB':
    case 'MOBI':
    case 'AZW':
    case 'AZW3':
      return 'stone';
    case 'PDF':
      return 'rust';
    case 'MD':
    case 'TXT':
      return 'slate';
    case 'HTML':
    case 'XML':
    case 'JSON':
      return 'indigo';
    case 'CSV':
    case 'XLS':
    case 'XLSX':
      return 'sage';
    default:
      return 'amber';
  }
}

export function triggerFileDownload(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
