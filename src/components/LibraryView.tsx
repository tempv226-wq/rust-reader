import { useMemo, useState } from 'react';
import { BookOpen, Link2, Plus, Search, Trash2, X } from 'lucide-react';
import type { DocumentRecord } from '../types';

interface LibraryViewProps {
  documents: DocumentRecord[];
  activeDocId: string;
  onOpenDocument: (docId: string) => void;
  onDeleteDocument: (docId: string) => void;
  onOpenImport: (tab: 'file' | 'url') => void;
}

export function LibraryView({
  documents,
  activeDocId,
  onOpenDocument,
  onDeleteDocument,
  onOpenImport,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState('ALL');

  const activeDocs = useMemo(() => documents.filter((d) => !d.deletedAt), [documents]);

  const formats = useMemo(() => {
    const set = new Set(activeDocs.map((d) => d.format));
    return ['ALL', ...Array.from(set)];
  }, [activeDocs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeDocs.filter((d) => {
      if (formatFilter !== 'ALL' && d.format !== formatFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.author.toLowerCase().includes(q) ||
        d.format.toLowerCase().includes(q)
      );
    });
  }, [activeDocs, formatFilter, query]);

  const currentDoc = activeDocs.find((d) => d.id === activeDocId) ?? activeDocs[0];

  return (
    <div className="flex h-full flex-col">
      {/* Minimal Material 3 Top Bar */}
      <header className="flex shrink-0 items-center justify-between px-4 pt-5 pb-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--rr-text)]">
            Rusty Md notes
          </h1>
          <p className="text-[11px] text-[var(--rr-text-muted)]">
            {activeDocs.length} books · free-flow offline
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenImport('url')}
            aria-label="Open document link"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--rr-border)] bg-[var(--rr-surface)] text-[var(--rr-text)] hover:bg-[var(--rr-surface-alt)]"
          >
            <Link2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onOpenImport('file')}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--rr-accent)] px-3.5 text-xs font-medium text-[var(--rr-accent-ink)] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Open</span>
          </button>
        </div>
      </header>

      {/* Search */}
      <div className="px-4 pb-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--rr-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search books…"
            aria-label="Search library"
            className="h-10 w-full rounded-full border border-[var(--rr-border)] bg-[var(--rr-surface)] pl-10 pr-8 text-sm focus:border-[var(--rr-accent)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[var(--rr-text-muted)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Clean format filter bar */}
        {formats.length > 2 && (
          <div className="mt-2.5 flex items-center gap-1 overflow-x-auto pb-0.5">
            {formats.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormatFilter(f)}
                className={`h-7 rounded-full px-3 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  formatFilter === f
                    ? 'bg-[var(--rr-accent-soft)] text-[var(--rr-accent)]'
                    : 'text-[var(--rr-text-muted)] hover:bg-[var(--rr-surface-alt)]'
                }`}
              >
                {f === 'ALL' ? 'All' : f}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable clean Material 3 list */}
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3">
        {/* Minimal Continue Reading widget */}
        {currentDoc && !query && formatFilter === 'ALL' && (
          <button
            type="button"
            onClick={() => onOpenDocument(currentDoc.id)}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--rr-border)] bg-[var(--rr-surface)] p-3.5 text-left hover:bg-[var(--rr-surface-alt)] transition-colors"
          >
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-[var(--rr-accent)]">Continue reading</p>
              <p className="mt-0.5 truncate font-display text-sm font-semibold text-[var(--rr-text)]">
                {currentDoc.title}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--rr-text-muted)] tabular-nums">
                {currentDoc.format} · {currentDoc.progress}% · Page {currentDoc.currentPage}/{currentDoc.pageCount}
              </p>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--rr-surface-alt)]">
                <div
                  className="h-full rounded-full bg-[var(--rr-accent)]"
                  style={{ width: `${currentDoc.progress}%` }}
                />
              </div>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--rr-accent-soft)] text-[var(--rr-accent)]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        )}

        {/* Typographic book rows (no cover image clutter) */}
        <div className="divide-y divide-[var(--rr-border)] overflow-hidden rounded-2xl border border-[var(--rr-border)] bg-[var(--rr-surface)]">
          {filtered.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-[var(--rr-text-muted)]">
              No books found. Tap <strong>Open</strong> to import PDF, MOBI, EPUB, DOC, or TXT.
            </p>
          ) : (
            filtered.map((doc) => {
              const isCurrent = doc.id === activeDocId;
              return (
                <div
                  key={doc.id}
                  className={`flex items-center gap-3 px-3.5 py-3 transition-colors ${
                    isCurrent ? 'bg-[var(--rr-accent-soft)]/35' : 'hover:bg-[var(--rr-surface-alt)]/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenDocument(doc.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--rr-surface-alt)] font-mono text-[10px] font-medium text-[var(--rr-text-muted)]">
                      {doc.format}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-semibold text-[var(--rr-text)]">
                        {doc.title}
                      </p>
                      <p className="truncate text-[11px] text-[var(--rr-text-muted)] tabular-nums">
                        {doc.author} · {doc.progress}% · {doc.pageCount}p
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDocument(doc.id)}
                    aria-label={`Remove ${doc.title}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--rr-text-muted)] hover:bg-[var(--rr-surface-alt)] hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <p className="px-1 pt-1 text-center text-[11px] text-[var(--rr-text-muted)] leading-relaxed">
          Opens PDF, MOBI, AZW, EPUB, DOC, DOCX, RTF, ODT, TXT, MD & HTML as clean free-flow text.
        </p>
      </div>
    </div>
  );
}
