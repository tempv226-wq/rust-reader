import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  ExternalLink,
  FileText,
  GraduationCap,
  Headphones,
  Link2,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { ReadingThemeSpec } from '../utils/themeTokens';
import {
  FREE_BOOK_SOURCES,
  getSourceMeta,
  type FreeBookResult,
  type FreeBookSourceId,
} from '../utils/freeBookSearch';
import { apiUrl } from '../utils/apiBase';

interface SearchViewProps {
  theme: ReadingThemeSpec;
  onOpenFreeBook: (book: FreeBookResult) => Promise<void>;
  onOpenUrlImport: () => void;
}

interface SearchApiResponse {
  query: string;
  source: string;
  results: FreeBookResult[];
  sourceStats?: Record<string, number>;
  elapsedMs?: number;
  error?: string;
}

const GENRE_CHIPS = [
  'Philosophy',
  'Fiction',
  'Science',
  'History',
  'Fantasy',
  'Poetry',
  'Psychology',
  'Classics',
];

const LIVE_SOURCES = FREE_BOOK_SOURCES.filter((s) => s.liveSearch);
const PORTAL_SOURCES = FREE_BOOK_SOURCES.filter((s) => !s.liveSearch);

const FORMAT_STYLES: Record<string, { bgLight: string; bgDark: string; textLight: string; textDark: string }> = {
  EPUB: {
    bgLight: 'rgba(22,163,74,0.12)',
    bgDark: 'rgba(34,197,94,0.22)',
    textLight: '#15803D',
    textDark: '#86EFAC',
  },
  PDF: {
    bgLight: 'rgba(220,38,38,0.11)',
    bgDark: 'rgba(248,113,113,0.2)',
    textLight: '#B91C1C',
    textDark: '#FCA5A5',
  },
  MOBI: {
    bgLight: 'rgba(124,58,237,0.11)',
    bgDark: 'rgba(167,139,250,0.22)',
    textLight: '#6D28D9',
    textDark: '#C4B5FD',
  },
  TXT: {
    bgLight: 'rgba(37,99,235,0.11)',
    bgDark: 'rgba(96,165,250,0.2)',
    textLight: '#1D4ED8',
    textDark: '#93C5FD',
  },
  HTML: {
    bgLight: 'rgba(13,148,136,0.11)',
    bgDark: 'rgba(45,212,191,0.2)',
    textLight: '#0F766E',
    textDark: '#5EEAD4',
  },
  AUDIO: {
    bgLight: 'rgba(234,88,12,0.11)',
    bgDark: 'rgba(251,146,60,0.2)',
    textLight: '#C2410C',
    textDark: '#FDBA74',
  },
};

// Lightweight in-memory state so switching Search -> Reader -> Search keeps results intact
let lastSearchState: {
  query: string;
  activeQuery: string;
  source: 'all' | FreeBookSourceId;
  results: FreeBookResult[];
  sourceStats: Record<string, number>;
} = {
  query: '',
  activeQuery: '',
  source: 'all',
  results: [],
  sourceStats: {},
};

export function SearchView({ theme, onOpenFreeBook, onOpenUrlImport }: SearchViewProps) {
  const [query, setQuery] = useState(lastSearchState.query);
  const [activeQuery, setActiveQuery] = useState(lastSearchState.activeQuery);
  const [sourceFilter, setSourceFilter] = useState<'all' | FreeBookSourceId>(lastSearchState.source);
  const [results, setResults] = useState<FreeBookResult[]>(lastSearchState.results);
  const [sourceStats, setSourceStats] = useState<Record<string, number>>(lastSearchState.sourceStats);
  const [loading, setLoading] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    lastSearchState = {
      query,
      activeQuery,
      source: sourceFilter,
      results,
      sourceStats,
    };
  }, [query, activeQuery, sourceFilter, results, sourceStats]);

  const runSearch = useCallback(async (rawQuery: string, source: 'all' | FreeBookSourceId) => {
    const trimmed = rawQuery.trim();
    if (trimmed.length < 2) {
      setError('Type at least 2 letters of a book name or genre.');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    setOpenError(null);
    setActiveQuery(trimmed);

    try {
      const res = await fetch(
        apiUrl(`/api/search-books?q=${encodeURIComponent(trimmed)}&source=${encodeURIComponent(source)}`),
        { signal: controller.signal }
      );
      const data = (await res.json()) as SearchApiResponse;
      if (!res.ok) {
        throw new Error(data.error || 'Could not search free book sites right now.');
      }
      setResults(data.results ?? []);
      setSourceStats(data.sourceStats ?? {});
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Unable to reach free book libraries.');
      setResults([]);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query, sourceFilter);
  };

  const handleChipClick = (value: string) => {
    setQuery(value);
    void runSearch(value, sourceFilter);
  };

  const handleSourceChange = (next: 'all' | FreeBookSourceId) => {
    setSourceFilter(next);
    if (activeQuery.trim().length >= 2) {
      void runSearch(activeQuery, next);
    }
  };

  const handleBookTap = async (book: FreeBookResult) => {
    if (loadingId) return;
    setOpenError(null);
    setLoadingId(book.id);
    try {
      await onOpenFreeBook(book);
    } catch (err) {
      setOpenError(
        err instanceof Error
          ? err.message
          : 'Could not open this book in EPUB mode. Try another edition.'
      );
    } finally {
      setLoadingId(null);
    }
  };

  const activeSourceCount = Object.values(sourceStats).filter((count) => count > 0).length;

  return (
    <div
      className="flex h-full flex-col overflow-hidden"
      style={{ backgroundColor: theme.bg, color: theme.text }}
    >
      {/* Top Header */}
      <header
        className="shrink-0 border-b px-4 pt-4 pb-3"
        style={{ borderColor: theme.border, backgroundColor: theme.bg }}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-lg font-bold tracking-tight">Search Books</h1>
            <p className="text-[11px]" style={{ color: theme.muted }}>
              100% free books · Tap any book to read in EPUB
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenUrlImport}
            aria-label="Paste book or document link"
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-medium transition-transform active:scale-95"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.border,
              color: theme.text,
            }}
          >
            <Link2 className="h-3.5 w-3.5" style={{ color: theme.accent }} />
            <span>Link</span>
          </button>
        </div>

        {/* Search Input Form */}
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div
            className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border px-3 py-2 transition-colors focus-within:border-[var(--rr-accent)]"
            style={{ backgroundColor: theme.surface, borderColor: theme.border }}
          >
            <Search className="h-4 w-4 shrink-0" style={{ color: theme.muted }} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search book name or genre…"
              aria-label="Search book name or genre"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:opacity-60"
              style={{ color: theme.text }}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  setError(null);
                  inputRef.current?.focus();
                }}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="flex h-10 shrink-0 items-center justify-center rounded-2xl px-4 text-xs font-semibold text-white transition-transform active:scale-95 disabled:opacity-60"
            style={{ backgroundColor: theme.accent }}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
          </button>
        </form>

        {/* Source Filter Row */}
        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => handleSourceChange('all')}
            className="shrink-0 rounded-xl border px-2.5 py-1 text-[11px] font-medium transition-colors"
            style={{
              backgroundColor: sourceFilter === 'all' ? theme.accent : theme.surface,
              borderColor: sourceFilter === 'all' ? theme.accent : theme.border,
              color: sourceFilter === 'all' ? '#FFFFFF' : theme.muted,
            }}
          >
            All sites
          </button>
          {LIVE_SOURCES.map((src) => {
            const active = sourceFilter === src.id;
            return (
              <button
                key={src.id}
                type="button"
                onClick={() => handleSourceChange(src.id)}
                className="shrink-0 rounded-xl border px-2.5 py-1 text-[11px] font-medium transition-colors"
                style={{
                  backgroundColor: active ? src.color : theme.surface,
                  borderColor: active ? src.color : theme.border,
                  color: active ? '#FFFFFF' : theme.muted,
                }}
              >
                {src.shortLabel}
              </button>
            );
          })}
        </div>
      </header>

      {/* Scrollable Results Content */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {/* Quick Genre Chips */}
        <div className="mb-3 flex flex-wrap gap-1.5">
          {GENRE_CHIPS.map((genre) => {
            const isActive = activeQuery.toLowerCase() === genre.toLowerCase();
            return (
              <button
                key={genre}
                type="button"
                onClick={() => handleChipClick(genre)}
                className="rounded-xl border px-2.5 py-1 text-[11px] font-medium transition-transform active:scale-95"
                style={{
                  backgroundColor: isActive
                    ? theme.isDark
                      ? 'rgba(22,163,74,0.22)'
                      : 'rgba(22,163,74,0.12)'
                    : theme.surface,
                  borderColor: isActive ? '#16A34A' : theme.border,
                  color: isActive ? (theme.isDark ? '#86EFAC' : '#15803D') : theme.text,
                }}
              >
                {genre}
              </button>
            );
          })}
        </div>

        {/* Inline Error Notices */}
        {error && (
          <div
            className="mb-3 rounded-2xl border px-3.5 py-2.5 text-xs"
            style={{
              backgroundColor: theme.isDark ? 'rgba(220,38,38,0.15)' : 'rgba(220,38,38,0.08)',
              borderColor: 'rgba(220,38,38,0.32)',
              color: theme.isDark ? '#FCA5A5' : '#B91C1C',
            }}
          >
            {error}
          </div>
        )}

        {openError && (
          <div
            className="mb-3 rounded-2xl border px-3.5 py-2.5 text-xs"
            style={{
              backgroundColor: theme.isDark ? 'rgba(234,88,12,0.15)' : 'rgba(234,88,12,0.08)',
              borderColor: 'rgba(234,88,12,0.32)',
              color: theme.isDark ? '#FDBA74' : '#C2410C',
            }}
          >
            {openError}
          </div>
        )}

        {/* Loading Skeleton Boxes */}
        {loading && (
          <div className="space-y-2.5" aria-label="Searching free book sites">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="flex animate-pulse gap-3 rounded-2xl border p-3.5"
                style={{ backgroundColor: theme.surface, borderColor: theme.border }}
              >
                <div
                  className="h-12 w-11 shrink-0 rounded-xl"
                  style={{ backgroundColor: theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }}
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div
                    className="h-3.5 w-3/4 rounded"
                    style={{ backgroundColor: theme.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }}
                  />
                  <div
                    className="h-2.5 w-1/2 rounded"
                    style={{ backgroundColor: theme.isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)' }}
                  />
                  <div className="flex gap-1.5 pt-1">
                    <div
                      className="h-4 w-12 rounded-md"
                      style={{ backgroundColor: theme.isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)' }}
                    />
                    <div
                      className="h-4 w-10 rounded-md"
                      style={{ backgroundColor: theme.isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)' }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Live Search Results — each book in its own separate rounded box */}
        {!loading && results.length > 0 && (
          <section aria-label="Book results">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold">
                {results.length} free {results.length === 1 ? 'book' : 'books'} for &ldquo;{activeQuery}&rdquo;
              </p>
              {activeSourceCount > 0 && (
                <span className="text-[11px]" style={{ color: theme.muted }}>
                  {activeSourceCount} {activeSourceCount === 1 ? 'library' : 'libraries'}
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              {results.map((book, idx) => {
                const meta = getSourceMeta(book.source);
                const isOpening = loadingId === book.id;
                const isPortal = book.fetchMode === 'portal';
                const IconComp =
                  book.source === 'openstax'
                    ? GraduationCap
                    : isPortal
                      ? Headphones
                      : BookOpen;

                const cardContent = (
                  <>
                    {/* Book Icon Box */}
                    <div
                      className="flex h-12 w-11 shrink-0 items-center justify-center rounded-xl border"
                      style={{
                        backgroundColor: theme.isDark ? meta.bgDark : meta.bgLight,
                        borderColor: `${meta.color}33`,
                        color: meta.color,
                      }}
                    >
                      <IconComp className="h-5 w-5" aria-hidden="true" />
                    </div>

                    {/* Book Details */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="line-clamp-2 text-[13px] font-semibold leading-snug">
                          {book.title}
                        </h3>
                        <span className="mt-0.5 shrink-0" style={{ color: theme.muted }}>
                          {isOpening ? (
                            <Loader2 className="h-4 w-4 animate-spin" style={{ color: '#16A34A' }} />
                          ) : isPortal ? (
                            <ExternalLink className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </span>
                      </div>

                      <p className="mt-0.5 truncate text-[11px]" style={{ color: theme.muted }}>
                        {book.author} · <span style={{ color: meta.color }}>{meta.shortLabel}</span>
                      </p>

                      {book.summary && (
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed" style={{ color: theme.muted }}>
                          {book.summary}
                        </p>
                      )}

                      {/* Page count + Format Badges */}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span
                          className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium"
                          style={{
                            borderColor: theme.border,
                            color: theme.text,
                            backgroundColor: theme.bg,
                          }}
                        >
                          <FileText className="h-2.5 w-2.5 opacity-70" />
                          {book.pagesLabel}
                        </span>

                        {book.availableFormats.slice(0, 4).map((fmt) => {
                          const st = FORMAT_STYLES[fmt] ?? FORMAT_STYLES.EPUB;
                          return (
                            <span
                              key={fmt}
                              className="rounded-md px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide"
                              style={{
                                backgroundColor: theme.isDark ? st.bgDark : st.bgLight,
                                color: theme.isDark ? st.textDark : st.textLight,
                              }}
                            >
                              {fmt}
                            </span>
                          );
                        })}

                        {book.genre && (
                          <span className="truncate text-[10px]" style={{ color: theme.muted }}>
                            {book.genre}
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                );

                const commonStyle = {
                  backgroundColor: theme.surface,
                  borderColor: isOpening ? '#16A34A' : theme.border,
                  animationDelay: `${Math.min(idx * 32, 240)}ms`,
                };

                if (isPortal) {
                  return (
                    <a
                      key={book.id}
                      href={book.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rr-list-item-in flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-transform active:scale-[0.99]"
                      style={commonStyle}
                    >
                      {cardContent}
                    </a>
                  );
                }

                return (
                  <button
                    key={book.id}
                    type="button"
                    disabled={loadingId !== null}
                    onClick={() => void handleBookTap(book)}
                    className="rr-list-item-in flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-transform active:scale-[0.99] disabled:opacity-75"
                    style={commonStyle}
                  >
                    {cardContent}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Empty State After Search */}
        {!loading && activeQuery && results.length === 0 && !error && (
          <div
            className="rounded-2xl border px-4 py-8 text-center"
            style={{ backgroundColor: theme.surface, borderColor: theme.border }}
          >
            <BookOpen className="mx-auto mb-2 h-7 w-7 opacity-40" />
            <p className="text-sm font-semibold">No books found for &ldquo;{activeQuery}&rdquo;</p>
            <p className="mt-1 text-xs" style={{ color: theme.muted }}>
              Try a shorter title, author surname, or tap a genre chip above.
            </p>
          </div>
        )}

        {/* Idle Welcome State: Show live searchable free libraries */}
        {!loading && !activeQuery && results.length === 0 && (
          <section className="space-y-3" aria-label="Searchable free libraries">
            <div
              className="flex items-start gap-3 rounded-2xl border p-3.5"
              style={{
                backgroundColor: theme.isDark ? 'rgba(22,163,74,0.1)' : 'rgba(22,163,74,0.06)',
                borderColor: 'rgba(22,163,74,0.28)',
              }}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-green-600/15 text-green-600 dark:text-green-400">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold">Search free books & open in EPUB</p>
                <p className="mt-0.5 text-[11px] leading-relaxed" style={{ color: theme.muted }}>
                  Searches Project Gutenberg, Standard Ebooks, Wikisource, OpenStax, LibriVox, Open Library, and Baen Free Library live.
                </p>
              </div>
            </div>

            <div>
              <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider" style={{ color: theme.muted }}>
                Live in-app libraries
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {LIVE_SOURCES.map((src, idx) => (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => {
                      setSourceFilter(src.id);
                      const seed =
                        src.id === 'openstax'
                          ? 'Physics'
                          : src.id === 'baen'
                            ? 'Fantasy'
                            : 'Classics';
                      setQuery(seed);
                      void runSearch(seed, src.id);
                    }}
                    className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition-transform active:scale-[0.98] ${
                      idx === LIVE_SOURCES.length - 1 && LIVE_SOURCES.length % 2 === 1 ? 'col-span-2' : ''
                    }`}
                    style={{ backgroundColor: theme.surface, borderColor: theme.border }}
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: theme.isDark ? src.bgDark : src.bgLight,
                        color: src.color,
                      }}
                    >
                      <BookOpen className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-semibold">{src.shortLabel}</p>
                      <p className="line-clamp-2 text-[10px] leading-snug" style={{ color: theme.muted }}>
                        {src.description}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Academic & Portal-Only Free Book Sites (DOAB, OAPEN, NDLI, Loyal Books) */}
        <section className="mt-5 pb-4" aria-label="More free academic and ebook sites">
          <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider" style={{ color: theme.muted }}>
            More free academic & ebook sites
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {PORTAL_SOURCES.map((src) => {
              const href = activeQuery ? src.searchUrl(activeQuery) : src.homeUrl;
              return (
                <a
                  key={src.id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start justify-between gap-2 rounded-2xl border p-3 transition-transform active:scale-[0.98]"
                  style={{ backgroundColor: theme.surface, borderColor: theme.border }}
                >
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] font-semibold" style={{ color: src.color }}>
                      {src.label}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug" style={{ color: theme.muted }}>
                      {src.description}
                    </p>
                  </div>
                  <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-60" />
                </a>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
