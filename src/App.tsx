import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Library, Search, Settings } from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  Annotation,
  Bookmark,
  CustomFontRecord,
  DocumentRecord,
  ReaderSettings,
} from './types';
import { SEED_ANNOTATIONS, SEED_BOOKMARKS, SEED_DOCUMENTS } from './data/seedLibrary';
import { DEFAULT_READER_SETTINGS, detectFormat } from './utils/formatLogic';
import { parseBufferAsDocument, type ParsedDocumentResult } from './utils/fileParsers';
import {
  clearCachedAccessToken,
  initGoogleAuth,
  signInWithGoogle,
  signOutFromGoogle,
} from './utils/googleAuth';
import {
  deleteBinaryBlob,
  loadCustomFontBlob,
  registerCustomFontFace,
  saveBinaryBlob,
  saveCustomFontBlob,
  storage,
} from './utils/storage';
import { resolveAccentSoft, resolveReadingTheme } from './utils/themeTokens';
import { LibraryView } from './components/LibraryView';
import { ReaderView } from './components/ReaderView';
import { BookmarksView } from './components/BookmarksView';
import { SettingsView } from './components/SettingsView';
import { SearchView } from './components/SearchView';
import { ImportModal } from './components/ImportModal';
import type { FreeBookResult } from './utils/freeBookSearch';
import { apiUrl } from './utils/apiBase';

type SimpleTab = 'library' | 'search' | 'reader' | 'settings';

export default function App() {
  const [tab, setTab] = useState<SimpleTab>('reader');
  const [showHighlightsSubpage, setShowHighlightsSubpage] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [documents, setDocuments] = useState<DocumentRecord[]>(
    () => storage.loadDocuments() ?? SEED_DOCUMENTS
  );
  const [annotations, setAnnotations] = useState<Annotation[]>(
    () => storage.loadAnnotations() ?? SEED_ANNOTATIONS
  );
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(
    () => storage.loadBookmarks() ?? SEED_BOOKMARKS
  );
  const [readerSettings, setReaderSettings] = useState<ReaderSettings>(
    () => storage.loadReaderSettings() ?? DEFAULT_READER_SETTINGS
  );
  const [customFonts, setCustomFonts] = useState<CustomFontRecord[]>(
    () => storage.loadCustomFonts() ?? []
  );
  const [activeDocId, setActiveDocId] = useState<string>(
    () => (storage.loadDocuments() ?? SEED_DOCUMENTS)[0]?.id ?? ''
  );
  const [jumpTarget, setJumpTarget] = useState<{ chapterIndex?: number; blockId?: string } | null>(null);
  const [importTab, setImportTab] = useState<'file' | 'url' | null>(null);

  // Google Sign-In & Drive OAuth state (token held strictly in memory)
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => storage.saveDocuments(documents), [documents]);
  useEffect(() => storage.saveAnnotations(annotations), [annotations]);
  useEffect(() => storage.saveBookmarks(bookmarks), [bookmarks]);
  useEffect(() => storage.saveReaderSettings(readerSettings), [readerSettings]);
  useEffect(() => storage.saveCustomFonts(customFonts), [customFonts]);

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
        setAuthNotice(null);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    customFonts.forEach((meta) => {
      void loadCustomFontBlob(meta.id).then((buf) => {
        if (buf) void registerCustomFontFace(meta, buf);
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Match outer Material 3 chrome to current reading theme (AMOLED / Light / Grey / Warm / Sepia)
  const theme = useMemo(() => resolveReadingTheme(readerSettings), [readerSettings]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme.isDark);
    root.classList.toggle('amoled', readerSettings.themeId === 'amoled');
    root.style.setProperty('--rr-bg', theme.bg);
    root.style.setProperty('--rr-surface', theme.surface);
    root.style.setProperty('--rr-surface-alt', theme.isDark ? '#1A1A1F' : theme.surface);
    root.style.setProperty('--rr-text', theme.text);
    root.style.setProperty('--rr-text-muted', theme.muted);
    root.style.setProperty('--rr-border', theme.border);
    const accentSoft = resolveAccentSoft(readerSettings, theme.isDark);
    root.style.setProperty('--rr-accent', theme.accent);
    root.style.setProperty('--rr-accent-soft', accentSoft);
    root.style.setProperty('--rr-accent-ink', theme.isDark ? '#121214' : '#FFFFFF');
  }, [readerSettings, theme]);

  // Direct link support: ?doc=https://... opens directly as EPUB free-flow text
  useEffect(() => {
    const docUrl = new URLSearchParams(window.location.search).get('doc');
    if (!docUrl) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(apiUrl(`/api/fetch-document?url=${encodeURIComponent(docUrl)}`));
        const payload = (await res.json()) as {
          finalUrl?: string;
          fileName?: string;
          contentType?: string;
          dataBase64?: string;
          sourceKind?: 'scribd';
          embedUrl?: string;
          hasSubstantialText?: boolean;
        };
        if (!res.ok || !payload.dataBase64 || cancelled) return;
        const bin = atob(payload.dataBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const fileName = payload.fileName ?? 'document.html';
        const parsed = await parseBufferAsDocument(
          bytes.buffer,
          fileName,
          detectFormat(fileName, payload.contentType),
          payload.contentType ?? '',
          payload.finalUrl ?? docUrl
        );
        parsed.doc.viewMode = 'reflowable';
        if (payload.sourceKind) parsed.doc.sourceKind = payload.sourceKind;
        if (payload.embedUrl) parsed.doc.embedUrl = payload.embedUrl;
        if (parsed.binaryBlob) await saveBinaryBlob(parsed.doc.id, parsed.binaryBlob);
        if (!cancelled) {
          setDocuments((prev) => [parsed.doc, ...prev]);
          setActiveDocId(parsed.doc.id);
          setJumpTarget(null);
          setControlsVisible(true);
          setTab('reader');
        }
      } catch {
        // Silent fallback to local shelf
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === activeDocId && !d.deletedAt) ?? documents.find((d) => !d.deletedAt) ?? null,
    [documents, activeDocId]
  );

  const handleGoogleSignIn = useCallback(async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await signInWithGoogle();
      setGoogleUser(result.user);
      setGoogleToken(result.accessToken);
    } catch (err) {
      setAuthNotice(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const handleGoogleSignOut = useCallback(async () => {
    await signOutFromGoogle();
    setGoogleUser(null);
    setGoogleToken(null);
    setAuthNotice(null);
  }, []);

  const handleAuthExpired = useCallback(() => {
    clearCachedAccessToken();
    setGoogleToken(null);
    setAuthNotice('Your Google Drive session expired. Please sign in again.');
  }, []);

  const handleOpenDriveBook = useCallback(
    async (buffer: ArrayBuffer, fileName: string, mimeType: string) => {
      const format = detectFormat(fileName, mimeType);
      const parsed = await parseBufferAsDocument(buffer, fileName, format, mimeType);
      if (parsed.doc.viewMode !== 'comic') parsed.doc.viewMode = 'reflowable';
      if (parsed.binaryBlob) await saveBinaryBlob(parsed.doc.id, parsed.binaryBlob);
      setDocuments((prev) => [parsed.doc, ...prev]);
      setActiveDocId(parsed.doc.id);
      setJumpTarget(null);
      setShowHighlightsSubpage(false);
      setTab('reader');
      setControlsVisible(true);
    },
    []
  );

  const handleOpenFreeBook = useCallback(async (book: FreeBookResult) => {
    const params = new URLSearchParams({
      url: book.downloadUrl,
      mode: book.fetchMode,
      title: book.title,
    });
    if (book.sourceUrl) params.set('fallbackUrl', book.sourceUrl);
    const res = await fetch(apiUrl(`/api/fetch-book?${params.toString()}`));
    const payload = (await res.json()) as {
      finalUrl?: string;
      fileName?: string;
      contentType?: string;
      dataBase64?: string;
      error?: string;
    };
    if (!res.ok || !payload.dataBase64) {
      throw new Error(payload.error || 'Could not download this book right now.');
    }
    const bin = atob(payload.dataBase64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const fileName = payload.fileName ?? `${book.title}.epub`;
    const parsed = await parseBufferAsDocument(
      bytes.buffer,
      fileName,
      detectFormat(fileName, payload.contentType),
      payload.contentType ?? '',
      book.sourceUrl || payload.finalUrl
    );
    // Open every free book right in reflowable EPUB free-flow reader mode
    parsed.doc.viewMode = 'reflowable';
    if (!parsed.doc.title || parsed.doc.title.toLowerCase() === 'book') {
      parsed.doc.title = book.title;
    }
    if (book.author && (!parsed.doc.author || parsed.doc.author === 'Unknown Author')) {
      parsed.doc.author = book.author;
    }
    parsed.doc.sourceUrl = book.sourceUrl || payload.finalUrl;
    if (parsed.binaryBlob) await saveBinaryBlob(parsed.doc.id, parsed.binaryBlob);
    setDocuments((prev) => [parsed.doc, ...prev]);
    setActiveDocId(parsed.doc.id);
    setJumpTarget(null);
    setShowHighlightsSubpage(false);
    setControlsVisible(true);
    setTab('reader');
  }, []);

  const handleImported = useCallback(async (results: ParsedDocumentResult[]) => {
    for (const item of results) {
      if (item.doc.viewMode !== 'comic') item.doc.viewMode = 'reflowable';
      if (item.binaryBlob) await saveBinaryBlob(item.doc.id, item.binaryBlob);
    }
    const newDocs = results.map((r) => r.doc);
    setDocuments((prev) => [...newDocs, ...prev]);
    if (newDocs[0]) {
      setActiveDocId(newDocs[0].id);
      setJumpTarget(null);
      setShowHighlightsSubpage(false);
      setTab('reader');
      setControlsVisible(true);
    }
  }, []);

  const handleUploadFont = useCallback(async (file: File) => {
    const ext = file.name.toLowerCase().endsWith('.otf') ? 'otf' : 'ttf';
    const familyName = file.name.replace(/\.(ttf|otf)$/i, '').replace(/[^a-zA-Z0-9_-]/g, '');
    const id = `font-${Date.now()}`;
    const buffer = await file.arrayBuffer();
    await saveCustomFontBlob(id, buffer);
    const meta: CustomFontRecord = {
      id,
      name: file.name.replace(/\.(ttf|otf)$/i, ''),
      familyName: familyName || `Font${Date.now()}`,
      format: ext,
      sizeBytes: buffer.byteLength,
      addedAt: Date.now(),
    };
    if (await registerCustomFontFace(meta, buffer)) {
      setCustomFonts((prev) => [...prev, meta]);
      setReaderSettings((prev) => ({ ...prev, fontFamily: meta.familyName }));
    }
  }, []);

  const handleUpdateProgress = useCallback(
    (docId: string, page: number, totalPages: number, chapterIndex: number, progress: number, blockId?: string) => {
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === docId
            ? {
                ...d,
                currentPage: page,
                pageCount: totalPages,
                currentChapterIndex: chapterIndex,
                currentBlockId: blockId ?? d.currentBlockId,
                progress,
                lastOpenedAt: Date.now(),
              }
            : d
        )
      );
    },
    []
  );

  const handleDeleteDocument = useCallback((docId: string) => {
    void deleteBinaryBlob(docId);
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    setAnnotations((prev) => prev.filter((a) => a.documentId !== docId));
    setBookmarks((prev) => prev.filter((b) => b.documentId !== docId));
  }, []);

  const handleToggleBookmark = useCallback(
    (doc: DocumentRecord, chapterIndex: number, page: number, excerpt?: string) => {
      setBookmarks((prev) => {
        const exists = prev.find((b) => b.documentId === doc.id && b.page === page);
        if (exists) return prev.filter((b) => b.id !== exists.id);
        return [
          {
            id: `bm-${Date.now()}`,
            documentId: doc.id,
            documentTitle: doc.title,
            chapterIndex,
            chapterTitle: doc.chapters[chapterIndex]?.title ?? '',
            page,
            excerpt: excerpt ?? '',
            createdAt: Date.now(),
          },
          ...prev,
        ];
      });
    },
    []
  );

  const showBottomNav = tab !== 'reader';

  return (
    <div
      className="flex min-h-dvh w-full items-center justify-center sm:p-4"
      style={{
        backgroundColor: theme.isDark ? '#0B0B0D' : '#E7E4DC',
      }}
    >
      {/* Clean Android Viewport Frame constrained strictly within 9:20, 9:16, and 16:9 */}
      <div
        className="relative flex h-dvh w-full max-w-[calc(100dvh*16/9)] flex-col overflow-hidden sm:h-[min(92dvh,860px)] sm:w-auto sm:aspect-[9/20] sm:max-w-[min(96vw,calc(92dvh*16/9))] sm:rounded-[34px] sm:border sm:shadow-2xl"
        style={{
          backgroundColor: theme.bg,
          color: theme.text,
          borderColor: theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(28,27,25,0.14)',
        }}
      >
        <div className="relative min-h-0 flex-1 overflow-hidden">
          {tab === 'library' && (
            <LibraryView
              documents={documents}
              activeDocId={activeDoc?.id ?? ''}
              onOpenDocument={(id) => {
                setActiveDocId(id);
                setJumpTarget(null);
                setTab('reader');
                setControlsVisible(true);
              }}
              onDeleteDocument={handleDeleteDocument}
              onOpenImport={(t) => setImportTab(t)}
            />
          )}

          {tab === 'search' && (
            <SearchView
              theme={theme}
              onOpenFreeBook={handleOpenFreeBook}
              onOpenUrlImport={() => setImportTab('url')}
            />
          )}

          {tab === 'reader' && activeDoc && (
            <ReaderView
              doc={activeDoc}
              annotations={annotations}
              bookmarks={bookmarks}
              settings={readerSettings}
              customFonts={customFonts}
              initialChapterIndex={jumpTarget?.chapterIndex}
              initialBlockId={jumpTarget?.blockId}
              controlsVisible={controlsVisible}
              onToggleControls={() => setControlsVisible((v) => !v)}
              onSetControlsVisible={setControlsVisible}
              onOpenLibrary={() => setTab('library')}
              onUpdateProgress={handleUpdateProgress}
              onUpdateDocumentChapters={(docId, nextChapters) => {
                setDocuments((prev) =>
                  prev.map((d) => (d.id === docId ? { ...d, chapters: nextChapters } : d))
                );
              }}
              onUpdateSettings={(patch) => setReaderSettings((prev) => ({ ...prev, ...patch }))}
              onUploadFont={(f) => void handleUploadFont(f)}
              onAddAnnotation={(ann) => {
                const now = Date.now();
                setAnnotations((prev) => [{ ...ann, id: `ann-${now}`, createdAt: now, updatedAt: now }, ...prev]);
              }}
              onDeleteAnnotation={(id) => setAnnotations((prev) => prev.filter((a) => a.id !== id))}
              onToggleBookmark={handleToggleBookmark}
            />
          )}

          {tab === 'reader' && !activeDoc && (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <p className="font-display text-base font-semibold">No book open</p>
              <button
                type="button"
                onClick={() => setImportTab('file')}
                className="mt-4 rounded-full bg-[var(--rr-accent)] px-5 py-2.5 text-xs font-medium text-white"
              >
                Open document
              </button>
            </div>
          )}

          {tab === 'settings' && !showHighlightsSubpage && (
            <SettingsView
              theme={theme}
              settings={readerSettings}
              customFonts={customFonts}
              documents={documents}
              highlightsCount={annotations.length}
              bookmarksCount={bookmarks.length}
              googleUser={googleUser}
              googleToken={googleToken}
              isSigningIn={isSigningIn}
              authNotice={authNotice}
              onGoogleSignIn={() => void handleGoogleSignIn()}
              onGoogleSignOut={() => void handleGoogleSignOut()}
              onAuthExpired={handleAuthExpired}
              onOpenDriveBook={handleOpenDriveBook}
              onUpdateSettings={(patch) => setReaderSettings((prev) => ({ ...prev, ...patch }))}
              onResetSettings={() => setReaderSettings({ ...DEFAULT_READER_SETTINGS })}
              onUploadFont={(f) => void handleUploadFont(f)}
              onOpenImport={(t) => setImportTab(t)}
              onOpenHighlights={() => setShowHighlightsSubpage(true)}
            />
          )}

          {tab === 'settings' && showHighlightsSubpage && (
            <div className="flex h-full flex-col overflow-hidden">
              <div
                className="flex shrink-0 items-center gap-2 border-b px-2 py-2"
                style={{ borderColor: theme.border, backgroundColor: theme.bg }}
              >
                <button
                  type="button"
                  onClick={() => setShowHighlightsSubpage(false)}
                  aria-label="Back to settings"
                  className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-current/10"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <span className="font-display text-sm font-semibold">Back to Settings</span>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                <BookmarksView
                  annotations={annotations}
                  bookmarks={bookmarks}
                  onJumpToLocation={(docId, chIdx, blockId) => {
                    setActiveDocId(docId);
                    setJumpTarget({ chapterIndex: chIdx, blockId });
                    setShowHighlightsSubpage(false);
                    setTab('reader');
                    setControlsVisible(true);
                  }}
                  onDeleteAnnotation={(id) => setAnnotations((prev) => prev.filter((a) => a.id !== id))}
                  onDeleteBookmark={(id) => setBookmarks((prev) => prev.filter((b) => b.id !== id))}
                />
              </div>
            </div>
          )}
        </div>

        {/* Clean 3-tab Android Material 3 Bottom Navigation: Library | Search | Settings */}
        {showBottomNav && (
          <nav
            aria-label="Bottom navigation"
            className="grid h-15 shrink-0 grid-cols-3 items-center border-t pb-safe"
            style={{
              backgroundColor: theme.isDark ? '#0D0D10' : theme.bg,
              borderColor: theme.border,
            }}
          >
            {(
              [
                ['library', 'Library', Library],
                ['search', 'Search', Search],
                ['settings', 'Settings', Settings],
              ] as [SimpleTab, string, typeof Library][]
            ).map(([id, label, Icon]) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id);
                    if (id !== 'settings') setShowHighlightsSubpage(false);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className="flex h-full flex-col items-center justify-center gap-0.5 transition-colors"
                  style={{ color: active ? theme.accent : theme.muted }}
                >
                  <span
                    className="flex h-6 w-12 items-center justify-center rounded-full transition-colors"
                    style={{
                      backgroundColor: active
                        ? resolveAccentSoft(readerSettings, theme.isDark)
                        : 'transparent',
                    }}
                  >
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <span className="text-[10px] font-medium">{label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Import Modal scoped inside 9×20 frame */}
        {importTab && (
          <ImportModal
            initialTab={importTab}
            onClose={() => setImportTab(null)}
            onImported={(res) => void handleImported(res)}
            onFontUploaded={(f) => void handleUploadFont(f)}
          />
        )}
      </div>
    </div>
  );
}
