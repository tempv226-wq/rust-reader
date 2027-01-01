import type {
  Annotation,
  BlockNode,
  DocumentChapter,
  DocumentFormat,
  DocumentRecord,
  ReaderSettings,
  ViewMode,
} from '../types';

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  themeId: 'light',
  customBg: '#F6F4EF',
  customText: '#1E1D1B',
  customAccent: '#B84A39',
  accentColor: 'rust',
  fontFamily: 'google-sans',
  fontSize: 18,
  fontWeight: 400,
  alignment: 'left',
  lineHeight: 1.72,
  paragraphSpacing: 20,
  letterSpacing: 0,
  wordSpacing: 0,
  pageWidth: 700,
  marginX: 32,
  firstLineIndent: false,
  hyphenation: false,
  dropCaps: false,
  bionicReading: false,
  highContrast: false,
  scrollMode: 'paginated',
  pageAnimation: 'slide',
  tapZones: true,
  volumeKeysNavigation: true,
  oneHandedMode: true,
  keepScreenAwake: false,
  rulerEnabled: false,
  rulerHeight: 42,
  rulerOpacity: 0.18,
  rulerColor: '#B84A39',
  paragraphFocus: false,
  brightness: 1,
  blueLightFilter: 0,
  autoScrollSpeed: 0,
  ttsRate: 1.0,
  showElapsedTime: false,
  pdfFitMode: 'width',
  pdfContinuous: true,
  pdfNightMode: false,
  pdfRotation: 0,
  orientationLock: 'auto',
};

const FORMAT_VIEW_MODE_MAP: Record<DocumentFormat, ViewMode> = {
  EPUB: 'reflowable',
  TXT: 'reflowable',
  MD: 'reflowable',
  HTML: 'reflowable',
  DOC: 'reflowable',
  DOCX: 'reflowable',
  RTF: 'reflowable',
  ODT: 'reflowable',
  MOBI: 'reflowable',
  AZW: 'reflowable',
  AZW3: 'reflowable',
  FB2: 'reflowable',
  PDF: 'reflowable',
  PPT: 'reflowable',
  PPTX: 'reflowable',
  XLS: 'reflowable',
  XLSX: 'reflowable',
  CSV: 'reflowable',
  CBZ: 'comic',
  CBR: 'comic',
  XML: 'reflowable',
  JSON: 'reflowable',
};

const SUPPORTED_EXTENSIONS: Record<string, DocumentFormat> = {
  pdf: 'PDF',
  epub: 'EPUB',
  txt: 'TXT',
  log: 'TXT',
  md: 'MD',
  markdown: 'MD',
  html: 'HTML',
  htm: 'HTML',
  doc: 'DOC',
  docx: 'DOCX',
  rtf: 'RTF',
  odt: 'ODT',
  ppt: 'PPT',
  pptx: 'PPTX',
  xls: 'XLS',
  xlsx: 'XLSX',
  csv: 'CSV',
  mobi: 'MOBI',
  azw: 'AZW',
  azw3: 'AZW3',
  fb2: 'FB2',
  cbz: 'CBZ',
  cbr: 'CBR',
  xml: 'XML',
  json: 'JSON',
};

export function detectFormat(fileName: string, contentType?: string): DocumentFormat {
  const cleanName = fileName.split('?')[0].split('#')[0];
  const ext = cleanName.includes('.') ? cleanName.split('.').pop()?.toLowerCase() ?? '' : '';
  if (ext && SUPPORTED_EXTENSIONS[ext]) {
    return SUPPORTED_EXTENSIONS[ext];
  }
  const ct = (contentType ?? '').toLowerCase();
  if (ct.includes('pdf')) return 'PDF';
  if (ct.includes('epub')) return 'EPUB';
  if (ct.includes('html')) return 'HTML';
  if (ct.includes('json')) return 'JSON';
  if (ct.includes('xml')) return 'XML';
  if (ct.includes('csv')) return 'CSV';
  if (ct.includes('markdown')) return 'MD';
  return 'TXT';
}

export function getViewModeForFormat(format: DocumentFormat): ViewMode {
  return FORMAT_VIEW_MODE_MAP[format] ?? 'reflowable';
}

export function isReflowableFormat(format: DocumentFormat): boolean {
  return getViewModeForFormat(format) === 'reflowable';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
}

export function computeContentHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function makeBlockId(chapterIdx: number, blockIdx: number): string {
  return `ch${chapterIdx}-b${blockIdx}`;
}

export function parseMarkdownToChapters(markdown: string, fallbackTitle = 'Document'): DocumentChapter[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const chapters: DocumentChapter[] = [];
  let currentTitle = fallbackTitle;
  let currentBlocks: BlockNode[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];

  const flushChapter = () => {
    if (currentBlocks.length > 0) {
      chapters.push({
        id: `ch-${chapters.length}`,
        title: currentTitle,
        blocks: currentBlocks.map((block, idx) => ({
          ...block,
          id: makeBlockId(chapters.length, idx),
        })),
      });
      currentBlocks = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        currentBlocks.push({
          id: '',
          type: 'code',
          text: codeLines.join('\n'),
        });
        codeLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      continue;
    }

    if (!trimmed) continue;

    if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      currentBlocks.push({ id: '', type: 'divider', text: '' });
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].replace(/\*\*|\*|`/g, '').trim();
      if (level <= 2 && currentBlocks.length > 0) {
        flushChapter();
      }
      if (level <= 2) {
        currentTitle = text || currentTitle;
      }
      currentBlocks.push({ id: '', type: 'heading', level, text });
      continue;
    }

    if (trimmed.startsWith('>')) {
      currentBlocks.push({
        id: '',
        type: 'blockquote',
        text: trimmed.replace(/^>\s?/, '').trim(),
      });
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      currentBlocks.push({
        id: '',
        type: 'list_item',
        text: trimmed.replace(/^([-*+]|\d+\.)\s+/, '').trim(),
      });
      continue;
    }

    currentBlocks.push({
      id: '',
      type: 'paragraph',
      text: trimmed,
    });
  }

  if (inCodeBlock && codeLines.length > 0) {
    currentBlocks.push({
      id: '',
      type: 'code',
      text: codeLines.join('\n'),
    });
  }

  flushChapter();

  if (chapters.length === 0) {
    return [
      {
        id: 'ch-0',
        title: fallbackTitle,
        blocks: [{ id: makeBlockId(0, 0), type: 'paragraph', text: '' }],
      },
    ];
  }
  return chapters;
}

const CHAPTER_HEADING_RE = /^(chapter\s+\d+|chapter\s+[ivxlcdm]+|book\s+[ivxlcdm\d]+|part\s+\d+|section\s+\d+|prologue|epilogue|preface|introduction)\b/i;

export function parsePlainTextToChapters(text: string, fallbackTitle = 'Document'): DocumentChapter[] {
  const paragraphs = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) {
    return [
      {
        id: 'ch-0',
        title: fallbackTitle,
        blocks: [{ id: makeBlockId(0, 0), type: 'paragraph', text: '' }],
      },
    ];
  }

  const chapters: DocumentChapter[] = [];
  let currentTitle = fallbackTitle;
  let currentBlocks: BlockNode[] = [];

  const flush = () => {
    if (currentBlocks.length > 0) {
      chapters.push({
        id: `ch-${chapters.length}`,
        title: currentTitle,
        blocks: currentBlocks.map((b, idx) => ({
          ...b,
          id: makeBlockId(chapters.length, idx),
        })),
      });
      currentBlocks = [];
    }
  };

  for (const para of paragraphs) {
    const singleLine = !para.includes('\n');
    const isShortHeading = singleLine && para.length <= 72 && CHAPTER_HEADING_RE.test(para);
    if (isShortHeading) {
      flush();
      currentTitle = para;
      currentBlocks.push({ id: '', type: 'heading', level: 1, text: para });
    } else {
      currentBlocks.push({
        id: '',
        type: 'paragraph',
        text: para.replace(/\n+/g, ' '),
      });
    }
  }
  flush();

  return chapters;
}

export function parseCsvToTable(csv: string): string[][] {
  const rows: string[][] = [];
  const normalized = csv.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export function extractTextFromRtf(rtf: string): string {
  return rtf
    .replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|header|footer|pict|\*)[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/gi, ' ')
    .replace(/\\par\b/g, '\n\n')
    .replace(/\\line\b/g, '\n')
    .replace(/\\tab\b/g, '\t')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex: string) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
    .replace(/[{}]/g, '')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|blockquote|br|tr)>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function splitBionicWord(word: string): { prefix: string; rest: string } {
  const letters = word.replace(/[^A-Za-z0-9]/g, '');
  if (letters.length <= 1) {
    return { prefix: word, rest: '' };
  }
  const leadMatch = word.match(/^[^A-Za-z0-9]*/);
  const leadOffset = leadMatch ? leadMatch[0].length : 0;
  const boldLen =
    letters.length <= 3 ? 1 : letters.length <= 6 ? 2 : Math.ceil(letters.length * 0.42);
  const splitAt = Math.min(word.length, leadOffset + boldLen);
  return {
    prefix: word.slice(0, splitAt),
    rest: word.slice(splitAt),
  };
}

export function countWordsInChapters(chapters: DocumentChapter[]): number {
  let count = 0;
  for (const ch of chapters) {
    for (const block of ch.blocks) {
      if (block.text) {
        count += block.text.trim().split(/\s+/).filter(Boolean).length;
      }
    }
  }
  return count;
}

export function estimatePageCount(chapters: DocumentChapter[], wordsPerPage = 240): number {
  const words = countWordsInChapters(chapters);
  return Math.max(1, Math.ceil(words / wordsPerPage));
}

export function estimateRemainingMinutes(
  doc: Pick<DocumentRecord, 'pageCount' | 'currentPage' | 'chapters'>,
  wordsPerMinute = 225
): number {
  const totalWords = countWordsInChapters(doc.chapters);
  if (totalWords === 0) {
    const remainingPages = Math.max(0, doc.pageCount - doc.currentPage);
    return Math.ceil(remainingPages * 1.1);
  }
  const ratio = Math.max(0, 1 - doc.currentPage / Math.max(1, doc.pageCount));
  return Math.max(0, Math.ceil((totalWords * ratio) / wordsPerMinute));
}

export function findDuplicateDocuments(docs: DocumentRecord[]): DocumentRecord[][] {
  const groups = new Map<string, DocumentRecord[]>();
  for (const doc of docs) {
    if (doc.deletedAt) continue;
    const key = doc.contentHash || `${doc.title.toLowerCase()}-${doc.sizeBytes}`;
    const list = groups.get(key) ?? [];
    list.push(doc);
    groups.set(key, list);
  }
  return Array.from(groups.values()).filter((g) => g.length > 1);
}

export function exportAnnotationsToTxt(annotations: Annotation[], bookTitle?: string): string {
  const header = bookTitle ? `${bookTitle} — Highlights & Notes` : 'Rusty Md notes — Highlights & Notes';
  const lines = [header, '='.repeat(header.length), ''];
  for (const ann of annotations) {
    lines.push(`[${ann.color.toUpperCase()} · ${ann.style.replace('_', ' ')}] ${ann.documentTitle} — ${ann.chapterTitle} (p. ${ann.page})`);
    lines.push(`"${ann.selectedText}"`);
    if (ann.note.trim()) {
      lines.push(`Note: ${ann.note.trim()}`);
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}

export function exportAnnotationsToMarkdown(annotations: Annotation[], bookTitle?: string): string {
  const header = bookTitle ? `# ${bookTitle} — Highlights & Notes` : '# Rusty Md notes — Highlights & Notes';
  const lines = [header, ''];
  for (const ann of annotations) {
    lines.push(`### ${ann.documentTitle} · ${ann.chapterTitle} (p. ${ann.page})`);
    lines.push(`- **Color:** ${ann.color} · **Style:** ${ann.style.replace('_', ' ')}`);
    lines.push(`> ${ann.selectedText}`);
    if (ann.note.trim()) {
      lines.push('', `**Note:** ${ann.note.trim()}`);
    }
    lines.push('', '---', '');
  }
  return lines.join('\n').trim();
}

export function documentToMarkdown(doc: DocumentRecord): string {
  const parts = [`# ${doc.title}`, `*${doc.author}*`, ''];
  for (const ch of doc.chapters) {
    parts.push(`## ${ch.title}`, '');
    for (const b of ch.blocks) {
      if (b.type === 'heading') parts.push(`### ${b.text}`, '');
      else if (b.type === 'blockquote') parts.push(`> ${b.text}`, '');
      else if (b.type === 'list_item') parts.push(`- ${b.text}`);
      else if (b.type === 'code') parts.push('```', b.text, '```', '');
      else if (b.type === 'divider') parts.push('---', '');
      else parts.push(b.text, '');
    }
  }
  return parts.join('\n').trim();
}

export function documentToPlainText(doc: DocumentRecord): string {
  const parts = [doc.title, `By ${doc.author}`, ''];
  for (const ch of doc.chapters) {
    parts.push(ch.title, '-'.repeat(Math.min(40, ch.title.length)), '');
    for (const b of ch.blocks) {
      if (b.type === 'divider') parts.push('---', '');
      else if (b.type === 'list_item') parts.push(`• ${b.text}`);
      else parts.push(b.text, '');
    }
  }
  return parts.join('\n').trim();
}

export function validateDocumentUrl(rawUrl: string): { valid: boolean; normalized?: string; reason?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: 'Please enter a document URL.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'Enter a valid web address starting with https:// or http://.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, reason: 'Only http:// and https:// document links are supported.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    return { valid: false, reason: 'Private or local network links cannot be fetched.' };
  }
  return { valid: true, normalized: parsed.toString() };
}

export interface SearchHit {
  documentId: string;
  documentTitle: string;
  chapterIndex: number;
  chapterTitle: string;
  blockId: string;
  snippet: string;
}

export function searchAcrossDocuments(docs: DocumentRecord[], query: string, limit = 40): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const hits: SearchHit[] = [];

  for (const doc of docs) {
    if (doc.deletedAt) continue;
    for (let ci = 0; ci < doc.chapters.length; ci++) {
      const ch = doc.chapters[ci];
      for (const block of ch.blocks) {
        const idx = block.text.toLowerCase().indexOf(q);
        if (idx !== -1) {
          const start = Math.max(0, idx - 36);
          const end = Math.min(block.text.length, idx + q.length + 54);
          const snippet = `${start > 0 ? '…' : ''}${block.text.slice(start, end)}${end < block.text.length ? '…' : ''}`;
          hits.push({
            documentId: doc.id,
            documentTitle: doc.title,
            chapterIndex: ci,
            chapterTitle: ch.title,
            blockId: block.id,
            snippet,
          });
          if (hits.length >= limit) return hits;
        }
      }
    }
  }
  return hits;
}

export function replaceTextInChapters(
  chapters: DocumentChapter[],
  find: string,
  replaceWith: string
): { chapters: DocumentChapter[]; replacements: number } {
  if (!find) return { chapters, replacements: 0 };
  let total = 0;
  const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(escaped, 'g');
  const updated = chapters.map((ch) => ({
    ...ch,
    blocks: ch.blocks.map((block) => {
      if (!block.text.includes(find)) return block;
      const matches = block.text.match(re);
      total += matches ? matches.length : 0;
      return {
        ...block,
        text: block.text.replace(re, replaceWith),
      };
    }),
  }));
  return { chapters: updated, replacements: total };
}

export interface ReaderPageSlice {
  pageNumber: number; // 1-indexed
  chapterIndex: number;
  chapterTitle: string;
  blocks: BlockNode[];
}

/**
 * Reflows chapters into real screen-sized pages based on font size and line spacing
 * so horizontal tap-right / tap-left navigation turns true EPUB-style pages.
 */
export function paginateChapters(
  chapters: DocumentChapter[],
  fontSize = 18,
  lineHeight = 1.72
): ReaderPageSlice[] {
  const scaleFactor = (18 / Math.max(12, fontSize)) * (1.72 / Math.max(1.2, lineHeight));
  const targetCharsPerPage = Math.max(360, Math.min(1350, Math.round(720 * scaleFactor)));
  const pages: ReaderPageSlice[] = [];

  for (let ci = 0; ci < chapters.length; ci++) {
    const ch = chapters[ci];
    let bucket: BlockNode[] = [];
    let bucketChars = 0;

    for (const block of ch.blocks) {
      const len = Math.max(60, block.text.length + (block.type === 'heading' ? 80 : 0));
      const onlyHeadings = bucket.length > 0 && bucket.every((b) => b.type === 'heading');
      if (bucket.length > 0 && !onlyHeadings && bucketChars + len > targetCharsPerPage) {
        pages.push({
          pageNumber: pages.length + 1,
          chapterIndex: ci,
          chapterTitle: ch.title,
          blocks: bucket,
        });
        bucket = [];
        bucketChars = 0;
      }
      bucket.push(block);
      bucketChars += len;
    }

    if (bucket.length > 0) {
      pages.push({
        pageNumber: pages.length + 1,
        chapterIndex: ci,
        chapterTitle: ch.title,
        blocks: bucket,
      });
    }
  }

  if (pages.length === 0) {
    return [
      {
        pageNumber: 1,
        chapterIndex: 0,
        chapterTitle: 'Document',
        blocks: [{ id: 'ch0-b0', type: 'paragraph', text: '' }],
      },
    ];
  }
  return pages;
}

/**
 * Splits paragraph text into plain and inline-highlighted word segments.
 * Never returns a full-paragraph highlight when a phrase matches the entire block.
 */
export function splitTextWithHighlights(
  text: string,
  phrases: string[]
): { text: string; highlighted: boolean }[] {
  if (!text) return [];
  const lower = text.toLowerCase();
  const ranges: [number, number][] = [];

  for (const raw of phrases) {
    const phrase = raw.trim().toLowerCase();
    if (!phrase || phrase.length >= text.length * 0.98) continue;
    let from = 0;
    while (from < lower.length) {
      const idx = lower.indexOf(phrase, from);
      if (idx === -1) break;
      ranges.push([idx, idx + phrase.length]);
      from = idx + phrase.length;
    }
  }

  if (ranges.length === 0) {
    return [{ text, highlighted: false }];
  }

  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: [number, number][] = [];
  for (const [start, end] of ranges) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }

  const out: { text: string; highlighted: boolean }[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) {
      out.push({ text: text.slice(cursor, start), highlighted: false });
    }
    out.push({ text: text.slice(start, end), highlighted: true });
    cursor = end;
  }
  if (cursor < text.length) {
    out.push({ text: text.slice(cursor), highlighted: false });
  }
  return out;
}
