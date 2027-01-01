export interface ScribdUrlInfo {
  isScribd: boolean;
  documentId?: string;
  slug?: string;
  embedUrl?: string;
  canonicalUrl?: string;
}

export interface ScribdExtractedDoc {
  title: string;
  author: string;
  paragraphs: string[];
  isPreviewOnly: boolean;
  hasSubstantialText: boolean;
  blockedReason?: string;
}

const ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
  '&lsquo;': '‘',
  '&rsquo;': '’',
  '&ldquo;': '“',
  '&rdquo;': '”',
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp|mdash|ndash|hellip|lsquo|rsquo|ldquo|rdquo);/g, (m) => ENTITY_MAP[m] ?? m);
}

/**
 * Strips replacement glyphs, private-use tofu boxes, control characters,
 * soft hyphens, and repairs common PDF ligatures.
 */
export function cleanGlyphs(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\uFB00/g, 'ff')
    .replace(/\uFB01/g, 'fi')
    .replace(/\uFB02/g, 'fl')
    .replace(/\uFB03/g, 'ffi')
    .replace(/\uFB04/g, 'ffl')
    .replace(/\uFB05/g, 'st')
    .replace(/\uFB06/g, 'st')
    .replace(/\uFEFF|\u200B|\u200C|\u200D|\u2060|\u00AD/g, '')
    .replace(/\uFFFD|\uFFFE|\uFFFF/g, '')
    .replace(/[\uE000-\uF8FF]/g, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '')
    .normalize('NFC')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/**
 * Detects Scribd's custom font-shifted obfuscated text spans (e.g. "Ugf Efvfdopafnt ob")
 * so unreadable gibberish is never shown in EPUB free-flow mode.
 */
export function isLikelyReadableText(text: string): boolean {
  const sample = text.trim();
  if (sample.length < 24) return false;
  if (/`/.test(sample)) return false;
  const weirdPunct = (sample.match(/[@\[\]{}|\\~^]/g) ?? []).length;
  if (weirdPunct > Math.max(2, sample.length * 0.02)) return false;

  // For Latin text, verify vowel-bearing words & common stopword presence
  const latinLetters = sample.match(/[A-Za-z]/g) ?? [];
  if (latinLetters.length > sample.length * 0.55) {
    const words = sample.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 2);
    const longWords = words.filter((w) => w.length >= 5);
    if (longWords.length >= 3) {
      const noVowel = longWords.filter((w) => !/[aeiouy]/.test(w)).length;
      if (noVowel / longWords.length > 0.25) return false;
    }
    if (words.length >= 6) {
      const common = new Set([
        'the', 'and', 'for', 'that', 'with', 'this', 'from', 'are', 'was', 'were',
        'have', 'has', 'had', 'not', 'but', 'you', 'your', 'can', 'will', 'our',
        'one', 'all', 'its', 'who', 'more', 'about', 'into', 'than', 'their', 'which',
        'is', 'in', 'to', 'of', 'on', 'at', 'by', 'as', 'an', 'be', 'or', 'it', 'we',
      ]);
      const hits = words.filter((w) => common.has(w)).length;
      if (hits / words.length < 0.08) return false;
    }
  }
  return true;
}

export function parseScribdUrl(rawUrl: string): ScribdUrlInfo {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { isScribd: false };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host.endsWith('scribd.com')) {
    return { isScribd: false };
  }

  const match = parsed.pathname.match(/\/(?:document|doc|book|read|presentation|embeds)\/(\d+)(?:\/([^/?#]+))?/i);
  if (!match) {
    return { isScribd: true, canonicalUrl: parsed.toString() };
  }

  const documentId = match[1];
  const rawSlug = match[2] && match[2].toLowerCase() !== 'content' ? decodeURIComponent(match[2]) : undefined;
  const slug = rawSlug ? rawSlug.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim() : undefined;

  return {
    isScribd: true,
    documentId,
    slug,
    embedUrl: `https://www.scribd.com/embeds/${documentId}/content`,
    canonicalUrl: `https://www.scribd.com/document/${documentId}${rawSlug ? `/${encodeURIComponent(rawSlug)}` : ''}`,
  };
}

function extractMetaTag(html: string, key: string): string {
  const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`, 'i');
  const m = html.match(re1) ?? html.match(re2);
  return m ? cleanGlyphs(decodeHtmlEntities(m[1])) : '';
}

function stripTags(snippet: string): string {
  return cleanGlyphs(decodeHtmlEntities(snippet.replace(/<[^>]+>/g, ' ')));
}

/**
 * Extracts only publicly accessible readable text from a Scribd HTML/embed response.
 * Does not bypass paywalls or private access controls.
 */
export function extractScribdReadableDocument(
  html: string,
  sourceUrl: string,
  slugHint?: string
): ScribdExtractedDoc {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const ogTitle = extractMetaTag(html, 'og:title');
  const rawTitle = ogTitle || (titleMatch ? stripTags(titleMatch[1]) : '') || slugHint || 'Scribd Document';
  const title = rawTitle
    .replace(/\s*\|\s*(?:Scribd|PDF|Free Download|DOCX|PPT).*$/i, '')
    .replace(/\s*[-–]\s*PDF.*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim() || slugHint || 'Scribd Document';

  const author = extractMetaTag(html, 'author') || 'Scribd Public Document';
  const paragraphs: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (text: string) => {
    let cleaned = cleanGlyphs(text);
    // Strip common Scribd page chrome prepended inside text-layer spans
    cleaned = cleaned
      .replace(/^Open navigation menu[\s\S]*?(?:Sign in\s+Sign in|Upload Projects\s+Sign in)\s*/i, '')
      .replace(/^\d+\s+ratings?\s+\d+%\s+found this document useful\s*\(\d+\s+votes?\)\s*[\d,KMB.]*\s*views?\s*\d*\s*pages?\s*/i, '')
      .replace(/^AI-enhanced title and description\s*/i, '')
      .trim();
    if (cleaned.length < 24) return;
    if (/^(cookie|javascript|enable javascript|sign in|subscribe|download\b|skip to main|access denied|outline\s+page view|no thumbnails available|open navigation menu|add to project|you are on page|\d+\s+ratings?\b|ai-enhanced title|scribd is the world's largest)/i.test(cleaned)) {
      return;
    }
    if (!isLikelyReadableText(cleaned)) return;
    const key = cleaned.toLowerCase().slice(0, 80);
    if (seen.has(key)) return;
    seen.add(key);
    paragraphs.push(cleaned);
  };

  // Detect hard bot-check / challenge pages cleanly
  if (
    /cf-browser-verification|Just a moment\.\.\.|Access Denied|Please verify you are a human|captcha/i.test(html) &&
    html.length < 40_000
  ) {
    return {
      title,
      author,
      paragraphs: [],
      isPreviewOnly: true,
      hasSubstantialText: false,
      blockedReason: 'Scribd blocked automated access with a verification check on this link.',
    };
  }

  // 1. Check JSON-LD metadata
  const ldBlocks = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const match of ldBlocks) {
    try {
      const parsed = JSON.parse(match[1]) as Record<string, unknown>;
      if (typeof parsed.articleBody === 'string') pushUnique(parsed.articleBody);
      if (typeof parsed.description === 'string') pushUnique(parsed.description);
    } catch {
      // Ignore malformed JSON-LD
    }
  }

  // 2. Public description / summary meta
  const ogDesc = extractMetaTag(html, 'og:description') || extractMetaTag(html, 'description');
  if (ogDesc) pushUnique(ogDesc);

  // 3. Remove script/style/header/nav/footer before scanning body paragraphs & embed text
  const bodyHtml = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ');

  // 4. Scribd text layer spans or normal paragraphs
  const textLayerSpans = bodyHtml.matchAll(/<span[^>]+class=["'][^"']*\ba\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi);
  const spanLine: string[] = [];
  for (const m of textLayerSpans) {
    const piece = stripTags(m[1]);
    if (piece) spanLine.push(piece);
    if (spanLine.length >= 600) break;
  }
  if (spanLine.length > 0) {
    const joined = spanLine.join(' ');
    for (let i = 0; i < joined.length; i += 480) {
      pushUnique(joined.slice(i, i + 480));
    }
  }

  const pMatches = bodyHtml.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi);
  for (const m of pMatches) {
    pushUnique(stripTags(m[1]));
    if (paragraphs.length >= 80) break;
  }

  const totalChars = paragraphs.reduce((sum, p) => sum + p.length, 0);
  const hasSubstantialText = paragraphs.length >= 1 && totalChars >= 120;
  const isPreviewOnly = paragraphs.length <= 2;

  if (paragraphs.length === 0) {
    return {
      title,
      author,
      paragraphs: [],
      isPreviewOnly: true,
      hasSubstantialText: false,
      blockedReason: `No public plain text was exposed for ${sourceUrl}. Open the Scribd viewer tab or upload the PDF/EPUB directly to read offline.`,
    };
  }

  return {
    title,
    author,
    paragraphs,
    isPreviewOnly,
    hasSubstantialText,
  };
}

export function buildEpubHtmlFromScribdDoc(doc: ScribdExtractedDoc, _sourceUrl: string): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const body =
    doc.paragraphs.length > 0
      ? doc.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('\n')
      : '<p>This Scribd document uses a custom page font, so its full pages are displayed in the embedded Scribd viewer.</p>';
  const note = doc.isPreviewOnly
    ? `<p><em>Public preview extracted from Scribd. Open Settings and tap Read Scribd pages to view the embedded pages, or upload the PDF/EPUB directly for full offline reading.</em></p>`
    : '';
  return `<!doctype html><html><head><title>${esc(doc.title)}</title></head><body><h1>${esc(doc.title)}</h1>\n${body}${note ? `\n${note}` : ''}</body></html>`;
}

/**
 * Formats reading session timer:
 * - 'start12h': 12-hour hour and minutes only (e.g. "4:21")
 * - 'elapsed': minutes elapsed since opening (e.g. "12m")
 */
export function formatReadingTimer(startedAtMs: number, nowMs: number, mode: 'start12h' | 'elapsed'): string {
  if (mode === 'elapsed') {
    const mins = Math.max(0, Math.floor((nowMs - startedAtMs) / 60_000));
    return `${mins}m`;
  }
  const d = new Date(startedAtMs);
  const h = d.getHours() % 12 || 12;
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * Formats a stopwatch-style reading timer strictly as elapsed duration
 * (e.g. "0:00", "0:42", "12:05", "1:03:09") — never a wall clock.
 */
export function formatElapsedTimer(elapsedSeconds: number): string {
  const total = Math.max(0, Math.floor(elapsedSeconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
