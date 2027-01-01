export type FreeBookSourceId =
  | 'gutenberg'
  | 'standard-ebooks'
  | 'wikisource'
  | 'openstax'
  | 'librivox'
  | 'openlibrary'
  | 'baen'
  | 'doab'
  | 'oapen'
  | 'ndl'
  | 'loyalbooks';

export type FreeBookFormat = 'EPUB' | 'PDF' | 'MOBI' | 'TXT' | 'HTML' | 'AUDIO';

export type FreeBookFetchMode =
  | 'direct-epub'
  | 'direct-txt'
  | 'direct-html'
  | 'direct-pdf'
  | 'wikisource'
  | 'standard-ebooks'
  | 'openstax'
  | 'archive-text'
  | 'portal';

export interface FreeBookResult {
  id: string;
  title: string;
  author: string;
  source: FreeBookSourceId;
  sourceLabel: string;
  sourceUrl: string;
  downloadUrl: string;
  format: FreeBookFormat;
  availableFormats: FreeBookFormat[];
  pagesLabel: string;
  pagesCount?: number;
  genre?: string;
  summary?: string;
  fetchMode: FreeBookFetchMode;
}

export interface FreeBookSourceMeta {
  id: FreeBookSourceId;
  label: string;
  shortLabel: string;
  homeUrl: string;
  color: string;
  bgLight: string;
  bgDark: string;
  liveSearch: boolean;
  description: string;
  searchUrl: (query: string) => string;
}

export const FREE_BOOK_SOURCES: FreeBookSourceMeta[] = [
  {
    id: 'gutenberg',
    label: 'Project Gutenberg',
    shortLabel: 'Gutenberg',
    homeUrl: 'https://www.gutenberg.org/',
    color: '#2563EB',
    bgLight: 'rgba(37,99,235,0.12)',
    bgDark: 'rgba(59,130,246,0.22)',
    liveSearch: true,
    description: '75,000+ free classic books',
    searchUrl: (q) => `https://www.gutenberg.org/ebooks/search/?query=${encodeURIComponent(q)}`,
  },
  {
    id: 'standard-ebooks',
    label: 'Standard Ebooks',
    shortLabel: 'Standard',
    homeUrl: 'https://standardebooks.org/',
    color: '#7C3AED',
    bgLight: 'rgba(124,58,237,0.12)',
    bgDark: 'rgba(167,139,250,0.22)',
    liveSearch: true,
    description: 'Formatted public-domain EPUBs',
    searchUrl: (q) => `https://standardebooks.org/ebooks?query=${encodeURIComponent(q)}`,
  },
  {
    id: 'wikisource',
    label: 'Wikisource',
    shortLabel: 'Wikisource',
    homeUrl: 'https://www.wikisource.org/',
    color: '#0D9488',
    bgLight: 'rgba(13,148,136,0.12)',
    bgDark: 'rgba(45,212,191,0.22)',
    liveSearch: true,
    description: 'Free books & historical texts',
    searchUrl: (q) => `https://en.wikisource.org/wiki/Special:Search?search=${encodeURIComponent(q)}`,
  },
  {
    id: 'openstax',
    label: 'OpenStax',
    shortLabel: 'OpenStax',
    homeUrl: 'https://openstax.org/',
    color: '#EA580C',
    bgLight: 'rgba(234,88,12,0.12)',
    bgDark: 'rgba(251,146,60,0.22)',
    liveSearch: true,
    description: 'Free educational textbooks',
    searchUrl: (q) => `https://openstax.org/subjects?query=${encodeURIComponent(q)}`,
  },
  {
    id: 'librivox',
    label: 'LibriVox',
    shortLabel: 'LibriVox',
    homeUrl: 'https://librivox.org/',
    color: '#16A34A',
    bgLight: 'rgba(22,163,74,0.12)',
    bgDark: 'rgba(34,197,94,0.22)',
    liveSearch: true,
    description: 'Free audiobooks & companion texts',
    searchUrl: (q) => `https://librivox.org/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'openlibrary',
    label: 'Open Library',
    shortLabel: 'OpenLibrary',
    homeUrl: 'https://openlibrary.org/',
    color: '#B84A39',
    bgLight: 'rgba(184,74,57,0.12)',
    bgDark: 'rgba(229,122,103,0.22)',
    liveSearch: true,
    description: 'Public full-text archive books',
    searchUrl: (q) => `https://openlibrary.org/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'baen',
    label: 'Baen Free Library',
    shortLabel: 'Baen',
    homeUrl: 'https://www.baen.com/allbooks/category/index/id/2012',
    color: '#4F46E5',
    bgLight: 'rgba(79,70,229,0.12)',
    bgDark: 'rgba(129,140,248,0.22)',
    liveSearch: true,
    description: 'Free sci-fi & fantasy',
    searchUrl: (q) => `https://www.baen.com/catalogsearch/result/?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'doab',
    label: 'DOAB',
    shortLabel: 'DOAB',
    homeUrl: 'https://www.doabooks.org/',
    color: '#0284C7',
    bgLight: 'rgba(2,132,199,0.12)',
    bgDark: 'rgba(56,189,248,0.22)',
    liveSearch: false,
    description: 'Free academic books',
    searchUrl: (q) => `https://directory.doabooks.org/discover?query=${encodeURIComponent(q)}`,
  },
  {
    id: 'oapen',
    label: 'OAPEN',
    shortLabel: 'OAPEN',
    homeUrl: 'https://www.oapen.org/',
    color: '#0891B2',
    bgLight: 'rgba(8,145,178,0.12)',
    bgDark: 'rgba(34,211,238,0.22)',
    liveSearch: false,
    description: 'Free academic ebooks',
    searchUrl: (q) => `https://library.oapen.org/discover?query=${encodeURIComponent(q)}`,
  },
  {
    id: 'ndl',
    label: 'NDLI',
    shortLabel: 'NDLI',
    homeUrl: 'https://ndl.iitkgp.ac.in/',
    color: '#9333EA',
    bgLight: 'rgba(147,51,234,0.12)',
    bgDark: 'rgba(192,132,252,0.22)',
    liveSearch: false,
    description: 'National Digital Library of India',
    searchUrl: (q) => `https://ndl.iitkgp.ac.in/result?q=${encodeURIComponent(JSON.stringify({ t: 'search', k: q }))}`,
  },
  {
    id: 'loyalbooks',
    label: 'Loyal Books',
    shortLabel: 'LoyalBooks',
    homeUrl: 'https://www.loyalbooks.com/',
    color: '#DB2777',
    bgLight: 'rgba(219,39,119,0.12)',
    bgDark: 'rgba(244,114,182,0.22)',
    liveSearch: false,
    description: 'Free ebooks & audiobooks',
    searchUrl: (q) => `https://www.loyalbooks.com/search?q=${encodeURIComponent(q)}`,
  },
];

export function getSourceMeta(id: FreeBookSourceId): FreeBookSourceMeta {
  return FREE_BOOK_SOURCES.find((s) => s.id === id) ?? FREE_BOOK_SOURCES[0];
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '));
}

export function gutenbergEpubUrlFromId(id: string | number): string {
  return `https://www.gutenberg.org/ebooks/${id}.epub.noimages`;
}

export function gutenbergTxtUrlFromId(id: string | number): string {
  return `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`;
}

export function gutenbergIdFromUrl(url?: string | null): string | null {
  if (!url) return null;
  const m = url.match(/gutenberg\.org\/(?:ebooks|etext|files|cache\/epub)\/(\d+)/i);
  return m ? m[1] : null;
}

export function buildStandardEbooksDownloadUrl(bookPath: string): string {
  const clean = bookPath.replace(/^https?:\/\/standardebooks\.org/i, '').replace(/\/+$/, '');
  const parts = clean.split('/').filter(Boolean); // ['ebooks', author, title, ...subtitles]
  if (parts.length < 3 || parts[0] !== 'ebooks') {
    return `https://standardebooks.org${clean.startsWith('/') ? clean : `/${clean}`}`;
  }
  const slug = parts.slice(1).join('_');
  return `https://standardebooks.org${clean}/downloads/${slug}.epub`;
}

export function estimatePagesFromDuration(totalSeconds: number): number | undefined {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return undefined;
  // Average audiobook narration is ~155 words/min; ~250 words per ebook page -> ~0.62 pages/min
  return Math.max(8, Math.round((totalSeconds / 60) * 0.62));
}

export function estimatePagesFromWords(words: number): number | undefined {
  if (!Number.isFinite(words) || words <= 0) return undefined;
  return Math.max(1, Math.round(words / 250));
}

export function parseGutenbergOpds(xml: string, limit = 12): FreeBookResult[] {
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)];
  const out: FreeBookResult[] = [];
  for (const m of entries) {
    const body = m[1];
    const idMatch = body.match(/<id>https?:\/\/www\.gutenberg\.org\/ebooks\/(\d+)\.opds<\/id>/i);
    if (!idMatch) continue;
    const bookId = idMatch[1];
    const titleRaw = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '';
    const title = stripTags(titleRaw);
    if (!title) continue;
    const authorRaw = body.match(/<content[^>]*>([\s\S]*?)<\/content>/i)?.[1] ?? '';
    const cleanedAuthor = stripTags(authorRaw);
    const author =
      cleanedAuthor && !/^\d+\s+downloads?$/i.test(cleanedAuthor)
        ? cleanedAuthor
        : 'Project Gutenberg';

    out.push({
      id: `gutenberg-${bookId}`,
      title,
      author,
      source: 'gutenberg',
      sourceLabel: 'Project Gutenberg',
      sourceUrl: `https://www.gutenberg.org/ebooks/${bookId}`,
      downloadUrl: gutenbergEpubUrlFromId(bookId),
      format: 'EPUB',
      availableFormats: ['EPUB', 'MOBI', 'TXT', 'HTML'],
      pagesLabel: 'Reflowable EPUB',
      genre: 'Public Domain',
      fetchMode: 'direct-epub',
    });
    if (out.length >= limit) break;
  }
  return out;
}

export function parseStandardEbooksHtml(html: string, limit = 10): FreeBookResult[] {
  const items = [...html.matchAll(/<li\s+typeof="schema:Book"[^>]*about="([^"]+)"[\s\S]*?<\/li>/gi)];
  const out: FreeBookResult[] = [];
  for (const m of items) {
    const pathSlug = m[1];
    const block = m[0];
    const titleMatch = block.match(/property="schema:name"[^>]*>([\s\S]*?)<\/span>/i);
    const title = titleMatch ? stripTags(titleMatch[1]) : '';
    if (!title) continue;

    const authorMatches = [...block.matchAll(/class="author"[\s\S]*?property="schema:name"[^>]*>([\s\S]*?)<\/span>/gi)];
    const author =
      authorMatches.length > 0
        ? authorMatches.map((a) => stripTags(a[1])).filter(Boolean).join(', ')
        : 'Standard Ebooks';

    out.push({
      id: `se-${pathSlug.replace(/[^a-z0-9]+/gi, '-')}`,
      title,
      author,
      source: 'standard-ebooks',
      sourceLabel: 'Standard Ebooks',
      sourceUrl: `https://standardebooks.org${pathSlug}`,
      downloadUrl: buildStandardEbooksDownloadUrl(pathSlug),
      format: 'EPUB',
      availableFormats: ['EPUB', 'MOBI'],
      pagesLabel: 'Curated EPUB',
      genre: 'Formatted Classic',
      fetchMode: 'standard-ebooks',
    });
    if (out.length >= limit) break;
  }
  return out;
}

export function parseWikisourceResults(json: unknown, limit = 8): FreeBookResult[] {
  const data = json as {
    query?: {
      search?: {
        pageid?: number;
        title?: string;
        snippet?: string;
        wordcount?: number;
        size?: number;
      }[];
    };
  };
  const items = data?.query?.search ?? [];
  const out: FreeBookResult[] = [];
  for (const item of items) {
    const title = (item.title ?? '').trim();
    if (!title || /^(Category|Template|Author|Index|Portal|Help|Wikisource):/i.test(title)) continue;
    const estPages = item.wordcount ? estimatePagesFromWords(item.wordcount) : undefined;
    const slug = encodeURIComponent(title.replace(/ /g, '_'));
    out.push({
      id: `ws-${item.pageid ?? slug}`,
      title,
      author: 'Wikisource Contributors',
      source: 'wikisource',
      sourceLabel: 'Wikisource',
      sourceUrl: `https://en.wikisource.org/wiki/${slug}`,
      downloadUrl: `https://en.wikisource.org/w/api.php?action=parse&page=${slug}&prop=text&format=json`,
      format: 'HTML',
      availableFormats: ['EPUB', 'HTML', 'TXT'],
      pagesCount: estPages,
      pagesLabel: estPages ? `~${estPages} pages` : 'Web text',
      genre: 'Archive & Literature',
      summary: item.snippet ? stripTags(item.snippet) : undefined,
      fetchMode: 'wikisource',
    });
    if (out.length >= limit) break;
  }
  return out;
}

export function parseLibrivoxResults(json: unknown, limit = 8): FreeBookResult[] {
  const data = json as {
    books?: {
      id?: string;
      title?: string;
      description?: string;
      url_text_source?: string;
      url_librivox?: string;
      num_sections?: string | number;
      totaltimesecs?: number;
      authors?: { first_name?: string; last_name?: string }[];
    }[];
  };
  const books = data?.books ?? [];
  const out: FreeBookResult[] = [];
  for (const b of books) {
    const title = (b.title ?? '').trim();
    if (!title) continue;
    const author =
      (b.authors ?? [])
        .map((a) => `${a.first_name ?? ''} ${a.last_name ?? ''}`.trim())
        .filter(Boolean)
        .join(', ') || 'LibriVox';
    const gutId = gutenbergIdFromUrl(b.url_text_source);
    const estPages = estimatePagesFromDuration(Number(b.totaltimesecs ?? 0));
    const sections = Number(b.num_sections ?? 0);
    const canReadAsEpub = Boolean(gutId);

    out.push({
      id: `lv-${b.id ?? title}`,
      title,
      author,
      source: 'librivox',
      sourceLabel: 'LibriVox',
      sourceUrl: b.url_librivox || b.url_text_source || 'https://librivox.org/',
      downloadUrl: gutId
        ? gutenbergEpubUrlFromId(gutId)
        : b.url_text_source || b.url_librivox || 'https://librivox.org/',
      format: canReadAsEpub ? 'EPUB' : 'AUDIO',
      availableFormats: canReadAsEpub ? ['EPUB', 'AUDIO', 'TXT'] : ['AUDIO'],
      pagesCount: estPages,
      pagesLabel: estPages
        ? `~${estPages} pages`
        : sections > 0
          ? `${sections} chapters`
          : 'Audiobook',
      genre: 'Public Audiobook',
      summary: b.description ? stripTags(b.description).slice(0, 180) : undefined,
      fetchMode: canReadAsEpub ? 'direct-epub' : 'portal',
    });
    if (out.length >= limit) break;
  }
  return out;
}

export interface OpenStaxCatalogItem {
  id: string;
  title: string;
  slug: string;
  subjects: string[];
  pdfUrl?: string;
  webUrl: string;
}

export function parseOpenStaxCatalog(json: unknown): OpenStaxCatalogItem[] {
  const data = json as {
    items?: {
      id?: number;
      title?: string;
      high_resolution_pdf_url?: string;
      meta?: { slug?: string; html_url?: string };
      book_subjects?: { subject_name?: string }[];
    }[];
  };
  const out: OpenStaxCatalogItem[] = [];
  for (const item of data?.items ?? []) {
    const title = (item.title ?? '').trim();
    const slug = (item.meta?.slug ?? '').trim();
    if (!title || !slug) continue;
    out.push({
      id: `openstax-${item.id ?? slug}`,
      title,
      slug,
      subjects: (item.book_subjects ?? []).map((s) => s.subject_name ?? '').filter(Boolean),
      pdfUrl: item.high_resolution_pdf_url || undefined,
      webUrl: item.meta?.html_url || `https://openstax.org/details/books/${slug}`,
    });
  }
  return out;
}

export function filterOpenStaxBooks(catalog: OpenStaxCatalogItem[], query: string, limit = 8): FreeBookResult[] {
  const q = query.trim().toLowerCase();
  const tokens = q.split(/\s+/).filter(Boolean);
  const matches = catalog.filter((item) => {
    const hay = `${item.title} ${item.subjects.join(' ')} textbook`.toLowerCase();
    return tokens.every((tok) => hay.includes(tok));
  });
  return matches.slice(0, limit).map((item) => ({
    id: item.id,
    title: item.title,
    author: 'OpenStax',
    source: 'openstax',
    sourceLabel: 'OpenStax',
    sourceUrl: item.webUrl,
    downloadUrl: item.pdfUrl || item.webUrl,
    format: item.pdfUrl ? 'PDF' : 'HTML',
    availableFormats: item.pdfUrl ? ['PDF', 'EPUB', 'HTML'] : ['HTML'],
    pagesLabel: 'Free Textbook',
    genre: item.subjects[0] || 'Textbook',
    summary: item.subjects.length > 0 ? `Subjects: ${item.subjects.join(', ')}` : 'Free peer-reviewed OpenStax textbook.',
    fetchMode: 'openstax',
  }));
}

export function parseOpenLibraryResults(json: unknown, limit = 8): FreeBookResult[] {
  const data = json as {
    docs?: {
      key?: string;
      title?: string;
      author_name?: string[];
      number_of_pages_median?: number;
      subject?: string[];
      ia?: string[];
      first_publish_year?: number;
      ebook_access?: string;
    }[];
  };
  const out: FreeBookResult[] = [];
  for (const doc of data?.docs ?? []) {
    const title = (doc.title ?? '').trim();
    if (!title) continue;
    const isPublic = doc.ebook_access === 'public';
    const iaId = isPublic ? doc.ia?.[0] : undefined;
    const pages = doc.number_of_pages_median && doc.number_of_pages_median > 0 ? doc.number_of_pages_median : undefined;
    const genre = doc.subject?.[0];

    // Only keep Open Library items that are publicly readable via Archive.org
    if (!iaId) continue;

    out.push({
      id: `ol-${(doc.key ?? iaId).replace(/[^a-z0-9]+/gi, '-')}`,
      title,
      author: doc.author_name?.slice(0, 2).join(', ') || 'Open Library',
      source: 'openlibrary',
      sourceLabel: 'Open Library',
      sourceUrl: `https://openlibrary.org${doc.key ?? ''}`,
      downloadUrl: `https://archive.org/download/${encodeURIComponent(iaId)}/${encodeURIComponent(iaId)}_djvu.txt`,
      format: 'TXT',
      availableFormats: ['EPUB', 'PDF', 'TXT'],
      pagesCount: pages,
      pagesLabel: pages ? `${pages} pages` : 'Full text',
      genre: genre ? genre.slice(0, 28) : doc.first_publish_year ? `Published ${doc.first_publish_year}` : 'Archive',
      fetchMode: 'archive-text',
    });
    if (out.length >= limit) break;
  }
  return out;
}

export interface BaenCatalogItem {
  title: string;
  url: string;
}

export function parseBaenCatalog(html: string): BaenCatalogItem[] {
  const seen = new Set<string>();
  const out: BaenCatalogItem[] = [];
  const rx = /href="(https:\/\/www\.baen\.com\/[a-z0-9][a-z0-9-]*\.html)"[^>]*>([^<]{3,90})<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(html)) !== null) {
    const url = m[1];
    const title = stripTags(m[2]);
    if (!title || /^(More|Read|Details|Download|Buy|Free Library|Baen)/i.test(title) || seen.has(url)) continue;
    seen.add(url);
    out.push({ title, url });
  }
  return out;
}

export function filterBaenBooks(catalog: BaenCatalogItem[], query: string, limit = 6): FreeBookResult[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const isSciFiQuery = tokens.some((t) => /^(sci|scifi|sf|fantasy|fiction|space|free|baen|novel)$/.test(t));
  const matches = catalog.filter((item) => {
    if (isSciFiQuery) return true;
    const hay = item.title.toLowerCase();
    return tokens.every((tok) => hay.includes(tok));
  });
  return matches.slice(0, limit).map((item, idx) => ({
    id: `baen-${idx}-${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`,
    title: item.title,
    author: 'Baen Free Library',
    source: 'baen',
    sourceLabel: 'Baen Free',
    sourceUrl: item.url,
    downloadUrl: item.url,
    format: 'HTML',
    availableFormats: ['EPUB', 'MOBI', 'HTML'],
    pagesLabel: 'Sci-Fi / Fantasy',
    genre: 'Sci-Fi & Fantasy',
    fetchMode: 'direct-html',
  }));
}

export function dedupeFreeBookResults(results: FreeBookResult[]): FreeBookResult[] {
  const best = new Map<string, FreeBookResult>();
  const rank = (r: FreeBookResult): number => {
    let score = 0;
    if (r.fetchMode === 'standard-ebooks') score += 5;
    if (r.fetchMode === 'direct-epub') score += 4;
    if (r.fetchMode === 'wikisource') score += 3;
    if (r.fetchMode === 'archive-text') score += 2;
    if (r.pagesCount) score += 2;
    if (r.availableFormats.length > 2) score += 1;
    return score;
  };

  for (const r of results) {
    const key = `${r.source}:${r.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`;
    const existing = best.get(key);
    if (!existing || rank(r) > rank(existing)) {
      best.set(key, r);
    }
  }
  return [...best.values()];
}

export function buildWikisourceEpubHtml(title: string, bodyHtml: string, sourceUrl: string): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cleaned = bodyHtml
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<table[^>]*class="[^"]*(?:metadata|ambox|navbox|header_notes)[^"]*"[\s\S]*?<\/table>/gi, '')
    .replace(/<div[^>]*class="[^"]*(?:ws-noexport|noprint|mw-editsection|toc)[^"]*"[\s\S]*?<\/div>/gi, '');
  return `<!doctype html><html><head><title>${esc(title)}</title></head><body><h1>${esc(title)}</h1>${cleaned}<p><em>Source: ${esc(sourceUrl)}</em></p></body></html>`;
}
