import { useRef, useState } from 'react';
import { FileUp, Link2, Loader2, X } from 'lucide-react';
import { detectFormat, validateDocumentUrl } from '../utils/formatLogic';
import { parseBufferAsDocument, parseImportedFile, type ParsedDocumentResult } from '../utils/fileParsers';
import { apiUrl } from '../utils/apiBase';

interface ImportModalProps {
  initialTab: 'file' | 'url';
  onClose: () => void;
  onImported: (results: ParsedDocumentResult[]) => void;
  onFontUploaded: (file: File) => void;
}

const ACCEPTED_TYPES =
  '.pdf,.epub,.txt,.md,.markdown,.html,.htm,.doc,.docx,.rtf,.odt,.ppt,.pptx,.xls,.xlsx,.csv,.mobi,.azw,.azw3,.fb2,.cbz,.cbr,.xml,.json,.ttf,.otf';

export function ImportModal({
  initialTab,
  onClose,
  onImported,
  onFontUploaded,
}: ImportModalProps) {
  const [tab, setTab] = useState<'file' | 'url'>(initialTab);
  const [urlInput, setUrlInput] = useState('');
  const [openAsReflowable, setOpenAsReflowable] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setBusy(true);
    try {
      const results: ParsedDocumentResult[] = [];
      for (const file of Array.from(files)) {
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.ttf') || lower.endsWith('.otf')) {
          onFontUploaded(file);
          continue;
        }
        const parsed = await parseImportedFile(file);
        results.push(parsed);
      }
      if (results.length > 0) {
        onImported(results);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse one or more files.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const check = validateDocumentUrl(urlInput);
    if (!check.valid || !check.normalized) {
      setError(check.reason ?? 'Enter a valid document URL.');
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(apiUrl(`/api/fetch-document?url=${encodeURIComponent(check.normalized)}`));
      const payload = (await res.json()) as {
        error?: string;
        finalUrl?: string;
        fileName?: string;
        contentType?: string;
        dataBase64?: string;
        sourceKind?: 'scribd';
        embedUrl?: string;
      };
      if (!res.ok || !payload.dataBase64) {
        throw new Error(payload.error ?? 'Could not fetch this document link.');
      }

      const binaryStr = atob(payload.dataBase64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }

      const fileName = payload.fileName ?? 'linked-document.html';
      const detected = detectFormat(fileName, payload.contentType);
      const parsed = await parseBufferAsDocument(
        bytes.buffer,
        fileName,
        detected,
        payload.contentType ?? '',
        payload.finalUrl ?? check.normalized
      );
      if (openAsReflowable && parsed.doc.viewMode !== 'comic') {
        parsed.doc.viewMode = 'reflowable';
      }
      if (payload.sourceKind) parsed.doc.sourceKind = payload.sourceKind;
      if (payload.embedUrl) parsed.doc.embedUrl = payload.embedUrl;
      onImported([parsed]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the requested link.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="absolute inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Import document or open link"
    >
      <div className="max-h-[88%] w-full overflow-y-auto rounded-t-[28px] border-t border-[var(--rr-border)] bg-[var(--rr-surface)] p-5">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--rr-border-strong)]" />
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Open document</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--rr-text-muted)] hover:bg-[var(--rr-surface-alt)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode switch */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-[var(--rr-surface-alt)] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('file');
              setError(null);
            }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl text-sm font-medium transition-colors ${
              tab === 'file' ? 'bg-[var(--rr-surface)] text-[var(--rr-text)] shadow-xs' : 'text-[var(--rr-text-muted)]'
            }`}
          >
            <FileUp className="h-4 w-4" aria-hidden="true" />
            <span>Local files</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('url');
              setError(null);
            }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl text-sm font-medium transition-colors ${
              tab === 'url' ? 'bg-[var(--rr-surface)] text-[var(--rr-text)] shadow-xs' : 'text-[var(--rr-text-muted)]'
            }`}
          >
            <Link2 className="h-4 w-4" aria-hidden="true" />
            <span>Document link</span>
          </button>
        </div>

        {tab === 'file' ? (
          <div className="mt-5">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                void handleFiles(e.dataTransfer.files);
              }}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                dragActive
                  ? 'border-[var(--rr-accent)] bg-[var(--rr-accent-soft)]'
                  : 'border-[var(--rr-border-strong)] bg-[var(--rr-bg)]'
              }`}
            >
              {busy ? (
                <Loader2 className="h-7 w-7 animate-spin text-[var(--rr-accent)]" />
              ) : (
                <FileUp className="h-7 w-7 text-[var(--rr-text-muted)]" />
              )}
              <p className="mt-3 text-sm font-medium">Choose files from device</p>
              <p className="mt-1.5 text-xs text-[var(--rr-text-muted)] leading-relaxed">
                PDF, EPUB, MOBI, AZW3, DOC, DOCX, TXT, MD, HTML, RTF, ODT, CSV, JSON, XML, FB2 &amp; TTF/OTF fonts.
              </p>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept={ACCEPTED_TYPES}
                className="sr-only"
                onChange={(e) => void handleFiles(e.target.files)}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => fileRef.current?.click()}
                className="mt-5 min-h-[42px] rounded-xl bg-[var(--rr-accent)] px-5 text-sm font-medium text-[var(--rr-accent-ink)] disabled:opacity-60"
              >
                {busy ? 'Importing…' : 'Choose files'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleLoadUrl(e)} className="mt-5 space-y-4">
            <div>
              <label htmlFor="doc-url-input" className="block text-sm font-medium">
                Public document URL
              </label>
              <input
                id="doc-url-input"
                type="url"
                required
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://www.scribd.com/document/... or PDF/EPUB URL"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--rr-border-strong)] bg-[var(--rr-bg)] px-3.5 text-sm focus:border-[var(--rr-accent)] focus:outline-none"
              />
              <p className="mt-1.5 text-xs text-[var(--rr-text-muted)]">
                Supports direct PDF, EPUB, TXT, HTML, and public Scribd links — opened in clean free-flow EPUB mode.
              </p>
            </div>

            <label className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--rr-surface-alt)] p-3.5 cursor-pointer">
              <div>
                <p className="text-sm font-medium">Free-flow EPUB text</p>
                <p className="text-xs text-[var(--rr-text-muted)]">
                  Reflow PDF, MOBI, TXT, DOC &amp; HTML to fit the screen
                </p>
              </div>
              <input
                type="checkbox"
                checked={openAsReflowable}
                onChange={(e) => setOpenAsReflowable(e.target.checked)}
                className="h-5 w-5 accent-[var(--rr-accent)]"
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--rr-accent)] text-sm font-medium text-[var(--rr-accent-ink)] disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Loading document…</span>
                </>
              ) : (
                <span>Fetch and read offline</span>
              )}
            </button>
          </form>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-600/10 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
