import { ArrowRight, BookOpen, Clock, Flame, Link2, Star, Upload } from 'lucide-react';
import type { AppSettings, DocumentRecord, ReadingStats } from '../types';
import { estimateRemainingMinutes, formatFileSize } from '../utils/formatLogic';
import { DocumentCover } from './DocumentCover';

interface HomeViewProps {
  documents: DocumentRecord[];
  stats: ReadingStats;
  appSettings: AppSettings;
  onOpenDocument: (docId: string) => void;
  onToggleFavorite: (docId: string) => void;
  onOpenImport: (tab: 'file' | 'url') => void;
  onGoLibrary: () => void;
}

export function HomeView({
  documents,
  stats,
  appSettings,
  onOpenDocument,
  onToggleFavorite,
  onOpenImport,
  onGoLibrary,
}: HomeViewProps) {
  const activeDocs = documents.filter((d) => !d.deletedAt);
  const sortedByRecent = [...activeDocs].sort(
    (a, b) => (b.lastOpenedAt ?? b.addedAt) - (a.lastOpenedAt ?? a.addedAt)
  );
  const continueDoc = sortedByRecent[0] ?? null;
  const favorites = activeDocs.filter((d) => d.favorite);
  const recents = sortedByRecent.slice(continueDoc ? 1 : 0, 7);

  const minutesPct = Math.min(100, Math.round((stats.todayMinutes / Math.max(1, appSettings.dailyGoalMinutes)) * 100));
  const pagesPct = Math.min(100, Math.round((stats.todayPages / Math.max(1, appSettings.dailyGoalPages)) * 100));

  const maxHistoryMin = Math.max(20, ...stats.history.map((h) => h.minutes));

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-10 md:py-10">
      {/* Top heading & quick actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--rr-text)] md:text-4xl">
            Good reading
          </h1>
          <p className="mt-1.5 text-sm text-[var(--rr-text-muted)]">
            {activeDocs.length} documents stored offline · {stats.streakDays}-day streak
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenImport('url')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-[var(--rr-border-strong)] bg-[var(--rr-surface)] px-4 py-2 text-sm font-medium text-[var(--rr-text)] whitespace-nowrap shrink-0 hover:bg-[var(--rr-surface-hover)] transition-colors"
          >
            <Link2 className="h-4 w-4 text-[var(--rr-text-muted)]" aria-hidden="true" />
            <span>Open link</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenImport('file')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[var(--rr-accent)] px-4 py-2 text-sm font-medium text-[var(--rr-accent-ink)] whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Import</span>
          </button>
        </div>
      </div>

      {/* Hero split: Continue reading + Reading statistics */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {continueDoc ? (
          <section className="group flex flex-col overflow-hidden rounded-3xl border border-[var(--rr-border)] bg-[var(--rr-surface)] lg:col-span-7">
            <div className="flex flex-1 flex-row">
              <button
                type="button"
                onClick={() => onOpenDocument(continueDoc.id)}
                className="relative m-4 aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-2xl border border-[var(--rr-border)] sm:m-0 sm:aspect-auto sm:w-52 sm:rounded-none sm:border-0 text-left"
                aria-label={`Continue reading ${continueDoc.title}`}
              >
                <DocumentCover doc={continueDoc} compact className="h-full w-full sm:p-4" />
              </button>
              <div className="flex flex-1 flex-col justify-between py-4 pr-4 sm:p-6 md:p-7">
                <div>
                  <p className="text-xs font-medium text-[var(--rr-accent)]">Continue reading</p>
                  <h2 className="mt-1 sm:mt-2 font-display text-lg font-semibold tracking-tight text-[var(--rr-text)] leading-tight sm:text-2xl">
                    {continueDoc.title}
                  </h2>
                  <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-[var(--rr-text-muted)]">{continueDoc.author}</p>
                  <p className="mt-2 sm:mt-3 text-[11px] sm:text-xs text-[var(--rr-text-muted)] tabular-nums">
                    {continueDoc.format}
                    <span aria-hidden="true"> · </span>
                    Page {continueDoc.currentPage} of {continueDoc.pageCount}
                    <span aria-hidden="true"> · </span>
                    {continueDoc.estimatedMinutes ?? estimateRemainingMinutes(continueDoc)} min left
                  </p>
                  {continueDoc.description && (
                    <p className="mt-4 hidden text-sm leading-relaxed text-[var(--rr-text-muted)] line-clamp-3 sm:block">
                      {continueDoc.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 sm:mt-6">
                  <div className="flex items-center justify-between text-[11px] sm:text-xs text-[var(--rr-text-muted)] tabular-nums">
                    <span>Progress</span>
                    <span className="font-medium text-[var(--rr-text)]">{continueDoc.progress}%</span>
                  </div>
                  <div className="mt-1.5 sm:mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--rr-surface-alt)]">
                    <div
                      className="h-full rounded-full bg-[var(--rr-accent)] transition-[width] duration-300"
                      style={{ width: `${continueDoc.progress}%` }}
                    />
                  </div>
                  <div className="mt-4 sm:mt-5 flex items-center gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenDocument(continueDoc.id)}
                      className="inline-flex min-h-[40px] sm:min-h-[44px] items-center gap-2 rounded-2xl bg-[var(--rr-accent)] px-4 sm:px-5 py-2 text-xs sm:text-sm font-medium text-[var(--rr-accent-ink)] whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
                    >
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                      <span>Resume reading</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(continueDoc.id)}
                      aria-label={continueDoc.favorite ? `Remove ${continueDoc.title} from favorites` : `Add ${continueDoc.title} to favorites`}
                      className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl border border-[var(--rr-border)] text-[var(--rr-text-muted)] hover:bg-[var(--rr-surface-hover)] hover:text-[var(--rr-accent)] transition-colors"
                    >
                      <Star className={`h-4 w-4 ${continueDoc.favorite ? 'fill-[var(--rr-accent)] text-[var(--rr-accent)]' : ''}`} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="flex flex-col items-center justify-center rounded-3xl border border-[var(--rr-border)] bg-[var(--rr-surface)] p-10 text-center lg:col-span-7">
            <BookOpen className="h-8 w-8 text-[var(--rr-text-muted)]" />
            <h2 className="mt-3 font-display text-xl font-semibold">Your shelf is empty</h2>
            <p className="mt-1.5 max-w-sm text-sm text-[var(--rr-text-muted)]">
              Import an EPUB, PDF, Markdown, or DOCX file, or paste a document link to start reading offline.
            </p>
            <button
              type="button"
              onClick={() => onOpenImport('file')}
              className="mt-5 min-h-[44px] rounded-2xl bg-[var(--rr-accent)] px-5 py-2.5 text-sm font-medium text-[var(--rr-accent-ink)]"
            >
              Import first document
            </button>
          </section>
        )}

        {/* Daily goal & 7-day cadence */}
        <section className="flex flex-col justify-between rounded-3xl border border-[var(--rr-border)] bg-[var(--rr-surface)] p-6 md:p-7 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[var(--rr-text)]">Reading rhythm</h2>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--rr-accent)] tabular-nums">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                {stats.streakDays} days
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-[var(--rr-text-muted)]">Today’s time</p>
                <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
                  {stats.todayMinutes}
                  <span className="ml-1 text-sm font-normal text-[var(--rr-text-muted)]">
                    / {appSettings.dailyGoalMinutes}m
                  </span>
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--rr-surface-alt)]">
                  <div className="h-full rounded-full bg-[var(--rr-accent)]" style={{ width: `${minutesPct}%` }} />
                </div>
              </div>

              <div>
                <p className="text-xs text-[var(--rr-text-muted)]">Today’s pages</p>
                <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
                  {stats.todayPages}
                  <span className="ml-1 text-sm font-normal text-[var(--rr-text-muted)]">
                    / {appSettings.dailyGoalPages}p
                  </span>
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--rr-surface-alt)]">
                  <div className="h-full rounded-full bg-[var(--rr-accent)]" style={{ width: `${pagesPct}%` }} />
                </div>
              </div>
            </div>
          </div>

          {/* Minimal 7-day bar strip */}
          <div className="mt-7">
            <div className="flex items-end justify-between gap-2 h-24">
              {stats.history.map((day, idx) => {
                const heightPct = Math.max(10, Math.round((day.minutes / maxHistoryMin) * 100));
                const isToday = idx === stats.history.length - 1;
                const label = new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' });
                return (
                  <div key={day.date} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[10px] text-[var(--rr-text-muted)] tabular-nums">{day.minutes}m</span>
                    <div className="flex w-full items-end justify-center h-14">
                      <div
                        title={`${day.date}: ${day.minutes} min, ${day.pages} pages`}
                        className={`w-full max-w-[26px] rounded-t-lg transition-all ${
                          isToday ? 'bg-[var(--rr-accent)]' : 'bg-[var(--rr-surface-alt)]'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className={`text-[11px] ${isToday ? 'font-semibold text-[var(--rr-text)]' : 'text-[var(--rr-text-muted)]'}`}>
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-[var(--rr-border)] pt-3.5 text-xs text-[var(--rr-text-muted)] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {Math.round((stats.totalMinutes / 60) * 10) / 10} hrs total
              </span>
              <span>{stats.totalPages} pages read</span>
            </div>
          </div>
        </section>
      </div>

      {/* Favorites shelf */}
      {favorites.length > 0 && (
        <section className="mt-10">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold tracking-tight">Favorites</h2>
            <button
              type="button"
              onClick={onGoLibrary}
              className="inline-flex items-center gap-1 text-sm font-medium text-[var(--rr-accent)] hover:opacity-80 whitespace-nowrap"
            >
              <span>View library</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {favorites.slice(0, 5).map((doc) => (
              <article key={doc.id} className="group flex flex-col">
                <button
                  type="button"
                  onClick={() => onOpenDocument(doc.id)}
                  className="aspect-[3/4] w-full overflow-hidden rounded-2xl border border-[var(--rr-border)] text-left"
                >
                  <DocumentCover doc={doc} className="h-full w-full" />
                </button>
                <div className="mt-2.5 px-0.5">
                  <button
                    type="button"
                    onClick={() => onOpenDocument(doc.id)}
                    className="block w-full text-left font-display text-sm font-semibold text-[var(--rr-text)] truncate hover:text-[var(--rr-accent)] transition-colors"
                  >
                    {doc.title}
                  </button>
                  <p className="mt-0.5 text-xs text-[var(--rr-text-muted)] truncate">
                    {doc.author}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--rr-text-muted)] tabular-nums">
                    {doc.progress}% · {doc.format}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Recently opened list */}
      {recents.length > 0 && (
        <section className="mt-10 pb-8">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold tracking-tight">Recently opened</h2>
            <span className="text-xs text-[var(--rr-text-muted)] tabular-nums">{recents.length} titles</span>
          </div>
          <div className="mt-4 divide-y divide-[var(--rr-border)] rounded-3xl border border-[var(--rr-border)] bg-[var(--rr-surface)]">
            {recents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center gap-4 px-4 py-3.5 sm:px-5 hover:bg-[var(--rr-surface-alt)]/60 transition-colors first:rounded-t-3xl last:rounded-b-3xl"
              >
                <button
                  type="button"
                  onClick={() => onOpenDocument(doc.id)}
                  className="h-16 w-12 shrink-0 overflow-hidden rounded-lg border border-[var(--rr-border)]"
                  aria-label={`Open ${doc.title}`}
                >
                  <DocumentCover doc={doc} compact className="h-full w-full" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDocument(doc.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <h3 className="font-display text-sm font-semibold text-[var(--rr-text)] truncate sm:text-base">
                    {doc.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--rr-text-muted)] truncate">
                    {doc.author} · {doc.format} · {formatFileSize(doc.sizeBytes)}
                  </p>
                </button>
                <div className="hidden w-28 flex-col items-end sm:flex">
                  <span className="text-xs font-medium text-[var(--rr-text)] tabular-nums">{doc.progress}%</span>
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[var(--rr-surface-alt)]">
                    <div
                      className="h-full rounded-full bg-[var(--rr-accent)]"
                      style={{ width: `${doc.progress}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(doc.id)}
                  aria-label={doc.favorite ? `Unfavorite ${doc.title}` : `Favorite ${doc.title}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--rr-text-muted)] hover:bg-[var(--rr-surface-hover)] hover:text-[var(--rr-accent)]"
                >
                  <Star className={`h-4 w-4 ${doc.favorite ? 'fill-[var(--rr-accent)] text-[var(--rr-accent)]' : ''}`} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
