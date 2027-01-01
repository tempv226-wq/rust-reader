import express from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import {
  buildEpubHtmlFromScribdDoc,
  extractScribdReadableDocument,
  parseScribdUrl,
} from './src/utils/scribdParser';
import {
  buildWikisourceEpubHtml,
  dedupeFreeBookResults,
  filterBaenBooks,
  filterOpenStaxBooks,
  gutenbergTxtUrlFromId,
  gutenbergIdFromUrl,
  parseBaenCatalog,
  parseGutenbergOpds,
  parseLibrivoxResults,
  parseOpenLibraryResults,
  parseOpenStaxCatalog,
  parseStandardEbooksHtml,
  parseWikisourceResults,
  type BaenCatalogItem,
  type FreeBookResult,
  type OpenStaxCatalogItem,
} from './src/utils/freeBookSearch';

const PORT = Number(process.env.PORT ?? 3000);
const MAX_DOC_BYTES = 6 * 1024 * 1024;
const MAX_BOOK_BYTES = 12 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 10_000;
const SEARCH_TIMEOUT_MS = 6_500;
const MAX_REDIRECTS = 4;

// Lightweight in-memory caches so repeat searches & catalog lookups are instant
let openStaxCache: { at: number; items: OpenStaxCatalogItem[] } | null = null;
let baenCache: { at: number; items: BaenCatalogItem[] } | null = null;
const searchCache = new Map<string, { at: number; payload: unknown }>();
const CATALOG_TTL_MS = 30 * 60_000;
const SEARCH_TTL_MS = 2 * 60_000;

function isPrivateIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 169 && b === 254) return true; // link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true; // multicast/reserved
    return false;
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // unique local
    if (lower.startsWith('fe80') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateIp(lower.replace('::ffff:', ''));
    }
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid document URL.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http and https document links are permitted.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Local or internal hostnames are not permitted.');
  }
  if (net.isIP(hostname) !== 0) {
    if (isPrivateIp(hostname)) {
      throw new Error('Private IP addresses are not permitted.');
    }
    return parsed;
  }
  const addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  if (addresses.length === 0) {
    throw new Error('Host could not be resolved.');
  }
  for (const addr of addresses) {
    if (isPrivateIp(addr.address)) {
      throw new Error('Link resolves to a restricted private address.');
    }
  }
  return parsed;
}

async function fetchPublicDocument(
  initialUrl: string,
  maxBytes: number = MAX_DOC_BYTES,
  timeoutMs: number = FETCH_TIMEOUT_MS
): Promise<{
  finalUrl: string;
  contentType: string;
  buffer: Buffer;
}> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safeUrl = await assertSafePublicUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(safeUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'RustReader/1.0 (https://rustreader.app; contact@rustreader.app)',
          Accept: 'application/epub+zip,application/pdf,text/plain,text/markdown,text/html,application/xhtml+xml,application/atom+xml,application/json,application/xml,text/csv,*/*;q=0.5',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) throw new Error('Redirect missing location header.');
        currentUrl = new URL(location, safeUrl).toString();
        continue;
      }

      if (!response.ok) {
        throw new Error(`Remote server responded with status ${response.status}.`);
      }

      const contentLength = Number(response.headers.get('content-length') ?? '0');
      if (contentLength > maxBytes) {
        throw new Error(`Document exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB size limit.`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Remote response body was empty.');
      }

      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > maxBytes) {
            await reader.cancel();
            throw new Error(`Document exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB size limit.`);
          }
          chunks.push(value);
        }
      }

      const contentType = response.headers.get('content-type') ?? 'text/plain; charset=utf-8';
      return {
        finalUrl: safeUrl.toString(),
        contentType,
        buffer: Buffer.concat(chunks),
      };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Too many redirects while fetching document.');
}

async function fetchJsonOrText(url: string): Promise<string> {
  const { buffer } = await fetchPublicDocument(url, 3 * 1024 * 1024, SEARCH_TIMEOUT_MS);
  return buffer.toString('utf8');
}

async function getOpenStaxCatalog(): Promise<OpenStaxCatalogItem[]> {
  if (openStaxCache && Date.now() - openStaxCache.at < CATALOG_TTL_MS) {
    return openStaxCache.items;
  }
  const raw = await fetchJsonOrText(
    'https://openstax.org/apps/cms/api/v2/pages/?type=books.Book&fields=title,slug,book_subjects,high_resolution_pdf_url&limit=150'
  );
  const items = parseOpenStaxCatalog(JSON.parse(raw));
  openStaxCache = { at: Date.now(), items };
  return items;
}

async function getBaenCatalog(): Promise<BaenCatalogItem[]> {
  if (baenCache && Date.now() - baenCache.at < CATALOG_TTL_MS) {
    return baenCache.items;
  }
  const raw = await fetchJsonOrText('https://www.baen.com/allbooks/category/index/id/2012');
  const items = parseBaenCatalog(raw);
  baenCache = { at: Date.now(), items };
  return items;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/fetch-document', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Missing url query parameter.' });
      return;
    }

    try {
      const scribdInfo = parseScribdUrl(rawUrl);
      if (scribdInfo.isScribd) {
        let bestDoc = null as ReturnType<typeof extractScribdReadableDocument> | null;
        let finalSourceUrl = scribdInfo.canonicalUrl ?? rawUrl;
        const candidates = [scribdInfo.embedUrl, scribdInfo.canonicalUrl, rawUrl].filter(
          (u, idx, arr): u is string => Boolean(u) && arr.indexOf(u) === idx
        );

        let lastError = '';
        for (const candidate of candidates) {
          try {
            const { finalUrl, buffer } = await fetchPublicDocument(candidate);
            const html = buffer.toString('utf8');
            const extracted = extractScribdReadableDocument(html, finalUrl, scribdInfo.slug);
            if (!bestDoc || extracted.paragraphs.length > bestDoc.paragraphs.length) {
              bestDoc = extracted;
              finalSourceUrl = finalUrl;
            }
            if (extracted.paragraphs.length >= 3 && !extracted.isPreviewOnly) {
              break;
            }
          } catch (err) {
            lastError = err instanceof Error ? err.message : 'Unable to fetch Scribd page.';
          }
        }

        if ((!bestDoc || bestDoc.paragraphs.length === 0) && !scribdInfo.embedUrl) {
          res.status(422).json({
            error:
              bestDoc?.blockedReason ||
              lastError ||
              'Scribd did not expose readable public text for this link. Download/upload the file directly to read offline.',
          });
          return;
        }

        const effectiveDoc = bestDoc ?? {
          title: scribdInfo.slug || 'Scribd Document',
          author: 'Scribd Public Document',
          paragraphs: [],
          isPreviewOnly: true,
          hasSubstantialText: false,
        };

        const epubHtml = buildEpubHtmlFromScribdDoc(effectiveDoc, finalSourceUrl);
        const outBuf = Buffer.from(epubHtml, 'utf8');
        const safeName = `${effectiveDoc.title.replace(/[/\\:*?"<>|]/g, '').trim() || 'scribd-document'}.html`;

        res.json({
          finalUrl: finalSourceUrl,
          fileName: safeName,
          contentType: 'text/html; charset=utf-8',
          sizeBytes: outBuf.byteLength,
          sourceKind: 'scribd',
          embedUrl: scribdInfo.embedUrl,
          isPreviewOnly: effectiveDoc.isPreviewOnly,
          hasSubstantialText: effectiveDoc.hasSubstantialText,
          paragraphCount: effectiveDoc.paragraphs.length,
          dataBase64: outBuf.toString('base64'),
        });
        return;
      }

      const { finalUrl, contentType, buffer } = await fetchPublicDocument(rawUrl);
      const urlObj = new URL(finalUrl);
      const rawName = decodeURIComponent(urlObj.pathname.split('/').pop() ?? '') || 'linked-document.html';
      const fileName = rawName.includes('.') ? rawName : `${rawName}${contentType.includes('pdf') ? '.pdf' : contentType.includes('json') ? '.json' : contentType.includes('html') ? '.html' : '.txt'}`;

      res.json({
        finalUrl,
        fileName,
        contentType,
        sizeBytes: buffer.byteLength,
        dataBase64: buffer.toString('base64'),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load document link.';
      res.status(400).json({ error: message });
    }
  });

  // Live federated search across free public book libraries
  app.get('/api/search-books', async (req, res) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const sourceFilter = typeof req.query.source === 'string' ? req.query.source.trim().toLowerCase() : 'all';
    if (rawQuery.length < 2) {
      res.status(400).json({ error: 'Enter at least 2 characters to search.' });
      return;
    }

    const cacheKey = `${sourceFilter}:${rawQuery.toLowerCase()}`;
    const cached = searchCache.get(cacheKey);
    if (cached && Date.now() - cached.at < SEARCH_TTL_MS) {
      res.json(cached.payload);
      return;
    }

    const startedAt = Date.now();
    const shouldRun = (id: string) => sourceFilter === 'all' || sourceFilter === id;
    const encoded = encodeURIComponent(rawQuery);

    const tasks: { id: string; promise: Promise<FreeBookResult[]> }[] = [];

    if (shouldRun('gutenberg')) {
      tasks.push({
        id: 'gutenberg',
        promise: fetchJsonOrText(`https://www.gutenberg.org/ebooks/search.opds/?query=${encoded}`).then((xml) =>
          parseGutenbergOpds(xml, 10)
        ),
      });
    }
    if (shouldRun('standard-ebooks')) {
      tasks.push({
        id: 'standard-ebooks',
        promise: fetchJsonOrText(`https://standardebooks.org/ebooks?query=${encoded}`).then((html) =>
          parseStandardEbooksHtml(html, 8)
        ),
      });
    }
    if (shouldRun('wikisource')) {
      tasks.push({
        id: 'wikisource',
        promise: fetchJsonOrText(
          `https://en.wikisource.org/w/api.php?action=query&list=search&srsearch=${encoded}&srlimit=8&format=json`
        ).then((txt) => parseWikisourceResults(JSON.parse(txt), 6)),
      });
    }
    if (shouldRun('openstax')) {
      tasks.push({
        id: 'openstax',
        promise: getOpenStaxCatalog().then((cat) => filterOpenStaxBooks(cat, rawQuery, 6)),
      });
    }
    if (shouldRun('librivox')) {
      tasks.push({
        id: 'librivox',
        promise: fetchJsonOrText(
          `https://librivox.org/api/feed/audiobooks/?title=^${encoded}&format=json&limit=6`
        ).then((txt) => parseLibrivoxResults(JSON.parse(txt), 6)),
      });
    }
    if (shouldRun('openlibrary')) {
      tasks.push({
        id: 'openlibrary',
        promise: fetchJsonOrText(
          `https://openlibrary.org/search.json?q=${encoded}&has_fulltext=true&limit=10&fields=key,title,author_name,number_of_pages_median,subject,ia,first_publish_year,ebook_access`
        ).then((txt) => parseOpenLibraryResults(JSON.parse(txt), 6)),
      });
    }
    if (shouldRun('baen')) {
      tasks.push({
        id: 'baen',
        promise: getBaenCatalog().then((cat) => filterBaenBooks(cat, rawQuery, 5)),
      });
    }

    const settled = await Promise.allSettled(tasks.map((t) => t.promise));
    const sourceStats: Record<string, number> = {};
    const combined: FreeBookResult[] = [];

    settled.forEach((result, i) => {
      const id = tasks[i].id;
      if (result.status === 'fulfilled') {
        sourceStats[id] = result.value.length;
        combined.push(...result.value);
      } else {
        sourceStats[id] = 0;
      }
    });

    const results = dedupeFreeBookResults(combined);
    const payload = {
      query: rawQuery,
      source: sourceFilter,
      results,
      sourceStats,
      elapsedMs: Date.now() - startedAt,
    };

    if (searchCache.size > 60) {
      const firstKey = searchCache.keys().next().value;
      if (firstKey) searchCache.delete(firstKey);
    }
    searchCache.set(cacheKey, { at: Date.now(), payload });
    res.json(payload);
  });

  // Safe book fetcher that returns EPUB/TXT/HTML/PDF content for reflowable Reader mode
  app.get('/api/fetch-book', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const fallbackUrl = typeof req.query.fallbackUrl === 'string' ? req.query.fallbackUrl.trim() : '';
    const mode = typeof req.query.mode === 'string' ? req.query.mode.trim() : 'direct-epub';
    const title = typeof req.query.title === 'string' ? req.query.title.trim() : 'Book';

    if (!rawUrl) {
      res.status(400).json({ error: 'Missing url query parameter.' });
      return;
    }

    try {
      const safeTitle = title.replace(/[/\\:*?"<>|]/g, '').trim() || 'free-book';

      // Wikisource API -> clean EPUB-ready HTML
      if (mode === 'wikisource') {
        const raw = await fetchJsonOrText(rawUrl);
        const parsed = JSON.parse(raw) as { parse?: { title?: string; text?: { '*'?: string } } };
        const bodyHtml = parsed?.parse?.text?.['*'] ?? '';
        if (!bodyHtml) {
          throw new Error('Wikisource returned no readable text for this page.');
        }
        const pageTitle = parsed?.parse?.title || title;
        const wrapped = buildWikisourceEpubHtml(pageTitle, bodyHtml, `https://en.wikisource.org/wiki/${encodeURIComponent(pageTitle.replace(/ /g, '_'))}`);
        const buf = Buffer.from(wrapped, 'utf8');
        res.json({
          finalUrl: rawUrl,
          fileName: `${safeTitle}.html`,
          contentType: 'text/html; charset=utf-8',
          sizeBytes: buf.byteLength,
          dataBase64: buf.toString('base64'),
        });
        return;
      }

      // Standard Ebooks: prefer the official public /text/single-page edition so every book opens in EPUB reflowable mode without hitting download verification gates
      if (mode === 'standard-ebooks') {
        const basePath = (fallbackUrl || rawUrl)
          .replace(/\/downloads\/[^?#]+$/i, '')
          .replace(/\/text\/single-page$/i, '')
          .replace(/\/+$/, '');
        const singlePageUrl = basePath.startsWith('https://standardebooks.org/ebooks/')
          ? `${basePath}/text/single-page`
          : '';
        const candidates = [singlePageUrl, rawUrl].filter(Boolean);

        for (const candidate of candidates) {
          try {
            const { finalUrl, contentType, buffer } = await fetchPublicDocument(candidate, MAX_BOOK_BYTES, 12_000);
            if (finalUrl.includes('/human-verifications/')) continue;
            if (contentType.includes('epub') || buffer.slice(0, 2).toString('ascii') === 'PK') {
              res.json({
                finalUrl,
                fileName: `${safeTitle}.epub`,
                contentType: 'application/epub+zip',
                sizeBytes: buffer.byteLength,
                dataBase64: buffer.toString('base64'),
              });
              return;
            }
            const xhtml = buffer.toString('utf8');
            if (xhtml.length > 2000 && !xhtml.includes('<title>Human Verification')) {
              const cleaned = xhtml
                .replace(/<script[\s\S]*?<\/script>/gi, '')
                .replace(/<style[\s\S]*?<\/style>/gi, '')
                .replace(/<header[\s\S]*?<\/header>/i, '')
                .replace(/<nav[\s\S]*?<\/nav>/gi, '');
              const outBuf = Buffer.from(cleaned, 'utf8');
              res.json({
                finalUrl,
                fileName: `${safeTitle}.html`,
                contentType: 'text/html; charset=utf-8',
                sizeBytes: outBuf.byteLength,
                dataBase64: outBuf.toString('base64'),
              });
              return;
            }
          } catch {
            // Try next candidate
          }
        }
        throw new Error('Could not load this Standard Ebooks edition right now. Try Gutenberg or Wikisource.');
      }

      // OpenStax textbook: return readable textbook overview HTML with direct web/PDF link if PDF exceeds browser size cap
      if (mode === 'openstax') {
        if (rawUrl.toLowerCase().endsWith('.pdf')) {
          try {
            const pdfRes = await fetchPublicDocument(rawUrl, MAX_BOOK_BYTES, 12_000);
            res.json({
              finalUrl: pdfRes.finalUrl,
              fileName: `${safeTitle}.pdf`,
              contentType: 'application/pdf',
              sizeBytes: pdfRes.buffer.byteLength,
              dataBase64: pdfRes.buffer.toString('base64'),
            });
            return;
          } catch {
            // Fallback to OpenStax detail overview page if textbook PDF is huge (often 50-150MB)
          }
        }
        const detailTarget = fallbackUrl || (rawUrl.toLowerCase().endsWith('.pdf') ? '' : rawUrl);
        if (!detailTarget) {
          throw new Error('This textbook PDF is too large for in-app download. Open it on OpenStax.');
        }
        const detailHtml = await fetchPublicDocument(detailTarget, MAX_DOC_BYTES, 10_000);
        res.json({
          finalUrl: detailHtml.finalUrl,
          fileName: `${safeTitle}.html`,
          contentType: 'text/html; charset=utf-8',
          sizeBytes: detailHtml.buffer.byteLength,
          dataBase64: detailHtml.buffer.toString('base64'),
        });
        return;
      }

      // Direct EPUB (Gutenberg / LibriVox companion): fallback to Gutenberg plain text if EPUB times out or is huge
      if (mode === 'direct-epub') {
        try {
          const epubRes = await fetchPublicDocument(rawUrl, MAX_BOOK_BYTES, 12_000);
          const isZip = epubRes.buffer.slice(0, 2).toString('ascii') === 'PK';
          res.json({
            finalUrl: epubRes.finalUrl,
            fileName: isZip ? `${safeTitle}.epub` : `${safeTitle}.html`,
            contentType: isZip ? 'application/epub+zip' : epubRes.contentType,
            sizeBytes: epubRes.buffer.byteLength,
            dataBase64: epubRes.buffer.toString('base64'),
          });
          return;
        } catch (err) {
          const gutId = gutenbergIdFromUrl(rawUrl);
          if (gutId) {
            const txtRes = await fetchPublicDocument(gutenbergTxtUrlFromId(gutId), MAX_BOOK_BYTES, 12_000);
            res.json({
              finalUrl: txtRes.finalUrl,
              fileName: `${safeTitle}.txt`,
              contentType: 'text/plain; charset=utf-8',
              sizeBytes: txtRes.buffer.byteLength,
              dataBase64: txtRes.buffer.toString('base64'),
            });
            return;
          }
          throw err;
        }
      }

      // Default: direct TXT / HTML / Archive.org fulltext / PDF
      const { finalUrl, contentType, buffer } = await fetchPublicDocument(rawUrl, MAX_BOOK_BYTES, 12_000);
      const isPdf = contentType.includes('pdf') || rawUrl.toLowerCase().endsWith('.pdf');
      const isZip = buffer.slice(0, 2).toString('ascii') === 'PK' && rawUrl.toLowerCase().endsWith('.epub');
      const isHtml = contentType.includes('html');
      const ext = isZip ? '.epub' : isPdf ? '.pdf' : isHtml ? '.html' : '.txt';

      res.json({
        finalUrl,
        fileName: `${safeTitle}${ext}`,
        contentType: isZip ? 'application/epub+zip' : contentType,
        sizeBytes: buffer.byteLength,
        dataBase64: buffer.toString('base64'),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to download book for reading.';
      res.status(400).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rust Reader server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Rust Reader server:', err);
  process.exit(1);
});
