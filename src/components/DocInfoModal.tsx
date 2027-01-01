import { useState } from 'react';
import { Copy, Download, Replace, Star, Trash2, X } from 'lucide-react';
import type { Collection, DocumentRecord } from '../types';
import {
  documentToMarkdown,
  documentToPlainText,
  formatFileSize,
  replaceTextInChapters,
} from '../utils/formatLogic';
import { triggerFileDownload } from '../utils/fileParsers';

interface DocInfoModalProps {
  doc: DocumentRecord;
  collections: Collection[];
  onClose: () => void;
  onUpdateDocument: (docId: string, patch: Partial<DocumentRecord>) => void;
  onDuplicateDocument: (doc: DocumentRecord) => void;
  onDeleteDocument: (docId: string) => void;
}

export function DocInfoModal({
  doc,
  collections,
  onClose,
  onUpdateDocument,
  onDuplicateDocument,
  onDeleteDocument,
}: DocInfoModalProps) {
  const [title, setTitle] = useState(doc.title);
  const [author, setAuthor] = useState(doc.author);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [replaceMsg, setReplaceMsg] = useState<string | null>(null);

  const saveMeta = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    onUpdateDocument(doc.id, { title: cleanTitle, author: author.trim() || 'Unknown Author' });
    onClose();
  };

  const toggleCollection = (colId: string) => {
    const exists = doc.collectionIds.includes(colId);
    const next = exists
      ? doc.collectionIds.filter((id) => id !== colId)
      : [...doc.collectionIds, colId];
    onUpdateDocument(doc.id, { collectionIds: next });
  };

  const handleFindReplace = () => {
    if (!findText) return;
    const res = replaceTextInChapters(doc.chapters, findText, replaceText);
    if (res.replacements > 0) {
      onUpdateDocument(doc.id, { chapters: res.chapters });
    }
    setReplaceMsg(
      res.replacements === 0
        ? 'No occurrences found.'
        : `Replaced ${res.replacements} occurrence${res.replacements === 1 ? '' : 's'}.`
    );
  };

  const safeFileBase = doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'document';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Document information for ${doc.title}`}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[var(--rr-border)] bg-[var(--rr-surface)] p-6 sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Document details</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document details"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--rr-text-muted)] hover:bg-[var(--rr-surface-alt)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Metadata form */}
        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor="doc-meta-title" className="block text-xs font-medium text-[var(--rr-text-muted)]">Title</label>
            <input
              id="doc-meta-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rr-border-strong)] bg-[var(--rr-bg)] px-3 text-sm focus:border-[var(--rr-accent)] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="doc-meta-author" className="block text-xs font-medium text-[var(--rr-text-muted)]">Author</label>
            <input
              id="doc-meta-author"
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rr-border-strong)] bg-[var(--rr-bg)] px-3 text-sm focus:border-[var(--rr-accent)] focus:outline-none"
            />
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2.5 border-y border-[var(--rr-border)] py-4 text-xs">
          <div>
            <dt className="text-[var(--rr-text-muted)]">Format & Mode</dt>
            <dd className="mt-0.5 font-medium capitalize">{doc.format} · {doc.viewMode}</dd>
          </div>
          <div>
            <dt className="text-[var(--rr-text-muted)]">File size</dt>
            <dd className="mt-0.5 font-medium tabular-nums">{formatFileSize(doc.sizeBytes)}</dd>
          </div>
          <div>
            <dt className="text-[var(--rr-text-muted)]">Pages & Chapters</dt>
            <dd className="mt-0.5 font-medium tabular-nums">{doc.pageCount} pages · {doc.chapters.length} ch</dd>
          </div>
          <div>
            <dt className="text-[var(--rr-text-muted)]">Fingerprint</dt>
            <dd className="mt-0.5 font-mono font-medium">{doc.contentHash}</dd>
          </div>
          {doc.sourceUrl && (
            <div className="col-span-2">
              <dt className="text-[var(--rr-text-muted)]">Source URL</dt>
              <dd className="mt-0.5 truncate font-mono text-[11px]">{doc.sourceUrl}</dd>
            </div>
          )}
        </dl>

        {/* Folders */}
        {collections.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-medium text-[var(--rr-text-muted)]">Folders</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {collections.map((c) => {
                const active = doc.collectionIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCollection(c.id)}
                    className={`min-h-[34px] rounded-xl px-3 text-xs font-medium transition-colors ${
                      active ? 'bg-[var(--rr-text)] text-[var(--rr-bg)]' : 'bg-[var(--rr-surface-alt)] text-[var(--rr-text-muted)]'
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Convert & export */}
        <div className="mt-5">
          <p className="text-xs font-medium text-[var(--rr-text-muted)]">Convert & export</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => triggerFileDownload(documentToPlainText(doc), `${safeFileBase}.txt`, 'text/plain;charset=utf-8')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--rr-surface-alt)] px-3 text-xs font-medium hover:bg-[var(--rr-surface-hover)]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export TXT</span>
            </button>
            <button
              type="button"
              onClick={() => triggerFileDownload(documentToMarkdown(doc), `${safeFileBase}.md`, 'text/markdown;charset=utf-8')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--rr-surface-alt)] px-3 text-xs font-medium hover:bg-[var(--rr-surface-hover)]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export Markdown</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onDuplicateDocument(doc);
                onClose();
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--rr-surface-alt)] px-3 text-xs font-medium hover:bg-[var(--rr-surface-hover)]"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Duplicate</span>
            </button>
          </div>
        </div>

        {/* Search & replace for editable docs */}
        {doc.isEditable && (
          <div className="mt-5 rounded-2xl bg-[var(--rr-surface-alt)] p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Replace className="h-3.5 w-3.5 text-[var(--rr-accent)]" aria-hidden="true" />
              <span>Find & replace</span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <input
                type="text"
                value={findText}
                onChange={(e) => setFindText(e.target.value)}
                placeholder="Find text"
                aria-label="Find text in document"
                className="min-h-[38px] rounded-xl border border-[var(--rr-border)] bg-[var(--rr-surface)] px-2.5 text-xs"
              />
              <input
                type="text"
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
                placeholder="Replace with"
                aria-label="Replace with text"
                className="min-h-[38px] rounded-xl border border-[var(--rr-border)] bg-[var(--rr-surface)] px-2.5 text-xs"
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--rr-text-muted)]">{replaceMsg ?? ''}</span>
              <button
                type="button"
                onClick={handleFindReplace}
                className="rounded-xl bg-[var(--rr-text)] px-3 py-1.5 text-xs font-medium text-[var(--rr-bg)]"
              >
                Replace all
              </button>
            </div>
          </div>
        )}

        {/* Footer actions */}
        <div className="mt-6 flex items-center justify-between gap-2 border-t border-[var(--rr-border)] pt-4">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onUpdateDocument(doc.id, { favorite: !doc.favorite })}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--rr-border)] px-3 text-xs font-medium hover:bg-[var(--rr-surface-alt)]"
            >
              <Star className={`h-3.5 w-3.5 ${doc.favorite ? 'fill-[var(--rr-accent)] text-[var(--rr-accent)]' : ''}`} />
              <span>{doc.favorite ? 'Favorited' : 'Favorite'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onDeleteDocument(doc.id);
                onClose();
              }}
              aria-label={`Delete ${doc.title}`}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--rr-text-muted)] hover:bg-red-600/10 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={saveMeta}
            className="min-h-[42px] rounded-xl bg-[var(--rr-accent)] px-5 text-sm font-medium text-[var(--rr-accent-ink)]"
          >
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
}
