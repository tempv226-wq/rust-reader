import { useMemo, useState } from 'react';
import { Bookmark as BookmarkIcon, Download, Trash2 } from 'lucide-react';
import type { Annotation, Bookmark, HighlightColor } from '../types';
import { exportAnnotationsToTxt } from '../utils/formatLogic';
import { triggerFileDownload } from '../utils/fileParsers';
import { HIGHLIGHT_COLORS } from '../utils/themeTokens';

interface BookmarksViewProps {
  annotations: Annotation[];
  bookmarks: Bookmark[];
  onJumpToLocation: (documentId: string, chapterIndex: number, blockId?: string) => void;
  onDeleteAnnotation: (id: string) => void;
  onDeleteBookmark: (id: string) => void;
}

const COLOR_FILTERS: HighlightColor[] = ['red', 'green', 'blue', 'yellow', 'violet'];

export function BookmarksView({
  annotations,
  bookmarks,
  onJumpToLocation,
  onDeleteAnnotation,
  onDeleteBookmark,
}: BookmarksViewProps) {
  const [colorFilter, setColorFilter] = useState<'all' | HighlightColor>('all');

  const filtered = useMemo(
    () => (colorFilter === 'all' ? annotations : annotations.filter((a) => a.color === colorFilter)),
    [annotations, colorFilter]
  );

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 items-center justify-between px-4 pt-5 pb-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Highlights</h1>
          <p className="text-[11px] text-[var(--rr-text-muted)] tabular-nums">
            {annotations.length} highlights · {bookmarks.length} bookmarks
          </p>
        </div>
        {annotations.length > 0 && (
          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                exportAnnotationsToTxt(filtered),
                'rust-reader-highlights.txt',
                'text/plain;charset=utf-8'
              )
            }
            aria-label="Export highlights"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--rr-border)] bg-[var(--rr-surface)] hover:bg-[var(--rr-surface-alt)]"
          >
            <Download className="h-4 w-4" />
          </button>
        )}
      </header>

      {/* 5-color filter row */}
      <div className="flex items-center gap-2 px-4 pb-3">
        <button
          type="button"
          onClick={() => setColorFilter('all')}
          className={`h-7 rounded-full px-3 text-[11px] font-medium ${
            colorFilter === 'all'
              ? 'bg-[var(--rr-text)] text-[var(--rr-bg)]'
              : 'bg-[var(--rr-surface-alt)] text-[var(--rr-text-muted)]'
          }`}
        >
          All
        </button>
        {COLOR_FILTERS.map((c) => {
          const active = colorFilter === c;
          return (
            <button
              key={c}
              type="button"
              aria-label={`Filter ${HIGHLIGHT_COLORS[c].label}`}
              onClick={() => setColorFilter(c)}
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-transform ${
                active ? 'scale-110 ring-2 ring-[var(--rr-text)]' : ''
              }`}
              style={{ backgroundColor: HIGHLIGHT_COLORS[c].swatch }}
            />
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3">
        {bookmarks.length > 0 && colorFilter === 'all' && (
          <div className="divide-y divide-[var(--rr-border)] rounded-2xl border border-[var(--rr-border)] bg-[var(--rr-surface)]">
            {bookmarks.map((bm) => (
              <div key={bm.id} className="flex items-center gap-2.5 px-3.5 py-2.5">
                <BookmarkIcon className="h-3.5 w-3.5 shrink-0 fill-[var(--rr-accent)] text-[var(--rr-accent)]" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => onJumpToLocation(bm.documentId, bm.chapterIndex, bm.blockId)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-xs font-semibold">{bm.documentTitle}</p>
                  <p className="text-[11px] text-[var(--rr-text-muted)] tabular-nums">Page {bm.page}</p>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBookmark(bm.id)}
                  aria-label="Delete bookmark"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--rr-text-muted)] hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {filtered.length === 0 ? (
          <p className="py-12 text-center text-xs text-[var(--rr-text-muted)]">
            Tap any paragraph while reading to highlight in Red, Green, Blue, Yellow, or Violet.
          </p>
        ) : (
          filtered.map((ann) => {
            const spec = HIGHLIGHT_COLORS[ann.color];
            return (
              <article
                key={ann.id}
                className="rounded-2xl border border-[var(--rr-border)] bg-[var(--rr-surface)] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onJumpToLocation(ann.documentId, ann.chapterIndex, ann.blockId)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="text-[11px] text-[var(--rr-text-muted)] tabular-nums">
                      <span className="font-semibold text-[var(--rr-text)]">{ann.documentTitle}</span> · p.{ann.page}
                    </p>
                    <p
                      className="mt-2 rounded-lg px-2.5 py-2 text-xs leading-relaxed text-[var(--rr-text)]"
                      style={{ backgroundColor: spec.bgLight }}
                    >
                      “{ann.selectedText}”
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAnnotation(ann.id)}
                    aria-label="Delete highlight"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--rr-text-muted)] hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {ann.note && (
                  <p className="mt-1.5 text-[11px] text-[var(--rr-text-muted)]">{ann.note}</p>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
