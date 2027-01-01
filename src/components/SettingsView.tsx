import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Download,
  FileUp,
  FolderOpen,
  Highlighter,
  Link2,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  Smartphone,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CustomFontRecord, DocumentRecord, ReaderSettings } from '../types';
import type { ReadingThemeSpec } from '../utils/themeTokens';
import { formatFileSize } from '../utils/formatLogic';
import {
  deleteDriveBook,
  downloadDriveBook,
  DriveAuthError,
  listDriveBooks,
  uploadBlobToDrive,
  uploadDocumentRecordToDrive,
  type DriveFileItem,
} from '../utils/googleDrive';
import { isGoogleAuthConfigured } from '../utils/googleAuth';
import { GoogleSignInButton } from './GoogleSignInButton';
import { SectionBox } from './PlayBookStepper';
import { ReaderSettingsSections } from './ReaderSettingsSections';
import { usePWAInstall } from '../utils/usePWAInstall';

interface SettingsViewProps {
  theme: ReadingThemeSpec;
  settings: ReaderSettings;
  customFonts: CustomFontRecord[];
  documents: DocumentRecord[];
  highlightsCount: number;
  bookmarksCount: number;
  googleUser: User | null;
  googleToken: string | null;
  isSigningIn: boolean;
  authNotice: string | null;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onAuthExpired: () => void;
  onOpenDriveBook: (buffer: ArrayBuffer, fileName: string, mimeType: string) => Promise<void>;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  onResetSettings: () => void;
  onUploadFont: (file: File) => void;
  onOpenImport: (tab: 'file' | 'url') => void;
  onOpenHighlights: () => void;
}

export function SettingsView({
  theme,
  settings,
  customFonts,
  documents,
  highlightsCount,
  bookmarksCount,
  googleUser,
  googleToken,
  isSigningIn,
  authNotice,
  onGoogleSignIn,
  onGoogleSignOut,
  onAuthExpired,
  onOpenDriveBook,
  onUpdateSettings,
  onResetSettings,
  onUploadFont,
  onOpenImport,
  onOpenHighlights,
}: SettingsViewProps) {
  const [resetNotice, setResetNotice] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveQuery, setDriveQuery] = useState('');
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveBusyId, setDriveBusyId] = useState<string | null>(null);
  const [driveUploading, setDriveUploading] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveStatus, setDriveStatus] = useState<string | null>(null);
  const [showShelfPicker, setShowShelfPicker] = useState(false);
  const [confirmDeleteFile, setConfirmDeleteFile] = useState<DriveFileItem | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const authConfigured = isGoogleAuthConfigured();
  const inputBg = theme.isDark ? '#1D1D23' : '#FFFFFF';
  const borderCol = theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(28,27,25,0.12)';

  const fetchDriveList = useCallback(
    async (query = driveQuery) => {
      if (!googleToken) return;
      setDriveLoading(true);
      setDriveError(null);
      try {
        const files = await listDriveBooks(googleToken, query);
        setDriveFiles(files);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          setDriveError(err.message);
          onAuthExpired();
        } else {
          setDriveError(err instanceof Error ? err.message : 'Unable to load Google Drive files.');
        }
      } finally {
        setDriveLoading(false);
      }
    },
    [driveQuery, googleToken, onAuthExpired]
  );

  useEffect(() => {
    if (googleToken) {
      void fetchDriveList('');
    } else {
      setDriveFiles([]);
      setDriveError(null);
      setDriveStatus(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleToken]);

  const handleUploadLocalFileToDrive = async (file: File | undefined) => {
    if (!file || !googleToken) return;
    setDriveUploading(true);
    setDriveError(null);
    setDriveStatus(null);
    try {
      const uploaded = await uploadBlobToDrive(
        googleToken,
        file,
        file.name,
        file.type || 'application/octet-stream'
      );
      setDriveFiles((prev) => [uploaded, ...prev.filter((f) => f.id !== uploaded.id)]);
      setDriveStatus(`Uploaded "${file.name}" to Rusty Md notes folder.`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDriveError(err.message);
        onAuthExpired();
      } else {
        setDriveError(err instanceof Error ? err.message : 'Upload failed.');
      }
    } finally {
      setDriveUploading(false);
    }
  };

  const handleUploadShelfDoc = async (doc: DocumentRecord) => {
    if (!googleToken) return;
    setShowShelfPicker(false);
    setDriveUploading(true);
    setDriveError(null);
    setDriveStatus(null);
    try {
      const uploaded = await uploadDocumentRecordToDrive(googleToken, doc);
      setDriveFiles((prev) => [uploaded, ...prev.filter((f) => f.id !== uploaded.id)]);
      setDriveStatus(`Saved "${doc.title}" to Google Drive.`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDriveError(err.message);
        onAuthExpired();
      } else {
        setDriveError(err instanceof Error ? err.message : 'Upload failed.');
      }
    } finally {
      setDriveUploading(false);
    }
  };

  const handleOpenFromDrive = async (file: DriveFileItem) => {
    if (!googleToken) return;
    setDriveBusyId(file.id);
    setDriveError(null);
    try {
      const downloaded = await downloadDriveBook(googleToken, file);
      await onOpenDriveBook(downloaded.buffer, downloaded.fileName, downloaded.mimeType);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDriveError(err.message);
        onAuthExpired();
      } else {
        setDriveError(err instanceof Error ? err.message : 'Failed to open Drive book.');
      }
    } finally {
      setDriveBusyId(null);
    }
  };

  const handleConfirmDeleteDriveFile = async () => {
    if (!confirmDeleteFile || !googleToken) return;
    const target = confirmDeleteFile;
    setConfirmDeleteFile(null);
    setDriveBusyId(target.id);
    setDriveError(null);
    try {
      await deleteDriveBook(googleToken, target.id);
      setDriveFiles((prev) => prev.filter((f) => f.id !== target.id));
      setDriveStatus(`Removed "${target.name}" from Drive.`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDriveError(err.message);
        onAuthExpired();
      } else {
        setDriveError(err instanceof Error ? err.message : 'Could not delete file.');
      }
    } finally {
      setDriveBusyId(null);
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden">
      {/* Sticky header */}
      <header
        className="shrink-0 border-b px-4 pb-3 pt-4"
        style={{ borderColor: theme.border, backgroundColor: theme.bg }}
      >
        <h1 className="font-display text-lg font-semibold leading-tight">Settings</h1>
        <p className="mt-0.5 text-[11px]" style={{ color: theme.muted }}>
          Google Drive, reading controls &amp; display
        </p>
      </header>

      {/* Scrollable colored section boxes */}
      <div className="flex-1 space-y-3.5 overflow-y-auto px-3.5 py-3.5">
        {/* 1. Google Sign-In & Google Drive */}
        <SectionBox
          title="Google Drive"
          subtitle={googleUser?.email ?? 'Sign in to upload & open books'}
          icon={<Cloud className="h-4 w-4" />}
          iconColor={theme.isDark ? '#93C5FD' : '#1D4ED8'}
          iconBgLight="#DBEAFE"
          iconBgDark="rgba(37,99,235,0.22)"
          theme={theme}
          rightSlot={
            googleUser ? (
              <button
                type="button"
                onClick={onGoogleSignOut}
                aria-label="Sign out"
                className="flex h-8 w-8 items-center justify-center rounded-full border hover:bg-current/10"
                style={{ borderColor: borderCol, color: theme.muted }}
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            ) : undefined
          }
        >
          {!googleUser || !googleToken ? (
            <div className="space-y-2.5">
              <p className="text-[11px] leading-relaxed" style={{ color: theme.muted }}>
                Connect your Google account to browse Drive books, open them in free-flow EPUB mode, and upload files to your Rusty Md notes folder.
              </p>
              <GoogleSignInButton
                onClick={onGoogleSignIn}
                loading={isSigningIn}
                isDark={theme.isDark}
              />
              {!authConfigured && (
                <p className="text-[10px] leading-snug" style={{ color: theme.muted }}>
                  Google sign-in finishes activating automatically once the project connection is provisioned.
                </p>
              )}
              {authNotice && (
                <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-[11px] text-red-600 dark:text-red-400">
                  {authNotice}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Signed-in account summary */}
              <div
                className="flex items-center gap-2.5 rounded-xl border px-2.5 py-2"
                style={{ borderColor: borderCol, backgroundColor: inputBg }}
              >
                {googleUser.photoURL ? (
                  <img
                    src={googleUser.photoURL}
                    alt={googleUser.displayName ?? 'Google profile'}
                    className="h-8 w-8 shrink-0 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                    style={{ backgroundColor: '#2563EB' }}
                  >
                    {(googleUser.displayName ?? googleUser.email ?? 'G').charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">{googleUser.displayName ?? 'Google Account'}</p>
                  <p className="truncate text-[10px]" style={{ color: theme.muted }}>
                    {googleUser.email}
                  </p>
                </div>
              </div>

              {/* Upload actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={driveUploading}
                  onClick={() => uploadInputRef.current?.click()}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl text-[11px] font-medium text-white disabled:opacity-60"
                  style={{ backgroundColor: '#2563EB' }}
                >
                  {driveUploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Upload file</span>
                </button>
                <button
                  type="button"
                  disabled={driveUploading || documents.length === 0}
                  onClick={() => setShowShelfPicker((v) => !v)}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border text-[11px] font-medium disabled:opacity-50"
                  style={{ borderColor: borderCol, backgroundColor: inputBg, color: theme.text }}
                >
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Upload book</span>
                </button>
                <input
                  ref={uploadInputRef}
                  type="file"
                  accept=".pdf,.epub,.mobi,.azw,.azw3,.doc,.docx,.txt,.md,.html,.rtf,.odt,.csv,.json,.xml,.fb2,.cbz"
                  className="sr-only"
                  onChange={(e) => {
                    void handleUploadLocalFileToDrive(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>

              {showShelfPicker && (
                <div
                  className="max-h-36 divide-y overflow-y-auto rounded-xl border px-2.5"
                  style={{ borderColor: borderCol, backgroundColor: inputBg }}
                >
                  {documents.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => void handleUploadShelfDoc(doc)}
                      className="flex w-full items-center justify-between gap-2 py-2 text-left text-[11px]"
                    >
                      <span className="truncate font-medium">{doc.title}</span>
                      <span className="shrink-0 text-[10px]" style={{ color: '#2563EB' }}>
                        Send
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Search & refresh live Drive books */}
              <div className="flex items-center gap-1.5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void fetchDriveList(driveQuery);
                  }}
                  className="relative flex-1"
                >
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                  <input
                    type="search"
                    value={driveQuery}
                    onChange={(e) => setDriveQuery(e.target.value)}
                    placeholder="Search Drive books…"
                    aria-label="Search Google Drive books"
                    className="h-9 w-full rounded-xl border pl-8 pr-2.5 text-xs focus:outline-none"
                    style={{ borderColor: borderCol, backgroundColor: inputBg, color: theme.text }}
                  />
                </form>
                <button
                  type="button"
                  onClick={() => void fetchDriveList(driveQuery)}
                  aria-label="Refresh Drive files"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                  style={{ borderColor: borderCol, backgroundColor: inputBg }}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${driveLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {driveStatus && (
                <p role="status" className="rounded-xl bg-emerald-500/10 px-2.5 py-1.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                  {driveStatus}
                </p>
              )}
              {driveError && (
                <div role="alert" className="rounded-xl bg-red-500/10 px-2.5 py-2 text-[10px] text-red-600 dark:text-red-400">
                  <p>{driveError}</p>
                  <button
                    type="button"
                    onClick={() => void fetchDriveList(driveQuery)}
                    className="mt-1 font-semibold underline"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Live Drive book list */}
              {driveLoading ? (
                <div className="space-y-2 py-1" aria-label="Loading Drive books">
                  <div className="h-11 animate-pulse rounded-xl bg-current/10" />
                  <div className="h-11 animate-pulse rounded-xl bg-current/10" />
                </div>
              ) : driveFiles.length === 0 ? (
                <div className="rounded-xl border border-dashed px-3 py-4 text-center" style={{ borderColor: borderCol }}>
                  <p className="text-[11px] font-medium">No matching books in Drive</p>
                  <p className="mt-0.5 text-[10px]" style={{ color: theme.muted }}>
                    Upload a PDF, EPUB, MOBI, TXT or DOCX above.
                  </p>
                </div>
              ) : (
                <div className="max-h-56 divide-y overflow-y-auto rounded-xl border" style={{ borderColor: borderCol, backgroundColor: inputBg }}>
                  {driveFiles.map((file) => {
                    const busy = driveBusyId === file.id;
                    return (
                      <div key={file.id} className="flex items-center gap-2 px-2.5 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[11px] font-medium">{file.name}</p>
                          <p className="text-[10px]" style={{ color: theme.muted }}>
                            {file.size ? formatFileSize(Number(file.size)) : 'Google Doc'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleOpenFromDrive(file)}
                          aria-label={`Open ${file.name} from Drive`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border disabled:opacity-50"
                          style={{ borderColor: borderCol, color: '#2563EB' }}
                        >
                          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                        </button>
                        {file.canDelete && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmDeleteFile(file)}
                            aria-label={`Delete ${file.name} from Drive`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg opacity-65 hover:bg-red-500/10 hover:text-red-500 hover:opacity-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </SectionBox>

        {/* 2. All Reader Settings (colored section boxes + Google Play Books steppers) */}
        <ReaderSettingsSections
          settings={settings}
          theme={theme}
          customFonts={customFonts}
          onChange={onUpdateSettings}
          onUploadFont={onUploadFont}
        />

        {/* 3. Tools & Shortcuts */}
        <SectionBox
          title="Library & saved notes"
          subtitle="Import files, links & highlights"
          icon={<FolderOpen className="h-4 w-4" />}
          iconColor={theme.isDark ? '#86EFAC' : '#15803D'}
          iconBgLight="#DCFCE7"
          iconBgDark="rgba(22,163,74,0.2)"
          theme={theme}
        >
          <div className="rounded-xl border" style={{ borderColor: borderCol, backgroundColor: inputBg }}>
            <button
              type="button"
              onClick={onOpenHighlights}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <Highlighter className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
                <span>Highlights &amp; bookmarks</span>
              </span>
              <span className="text-[10px] tabular-nums" style={{ color: theme.muted }}>
                {highlightsCount} · {bookmarksCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenImport('file')}
              className="flex w-full items-center justify-between border-t px-3 py-2.5 text-left text-xs"
              style={{ borderColor: borderCol }}
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <FileUp className="h-3.5 w-3.5 text-blue-500" aria-hidden="true" />
                <span>Import from device</span>
              </span>
              <span className="text-[10px]" style={{ color: theme.muted }}>
                PDF, MOBI, EPUB…
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenImport('url')}
              className="flex w-full items-center justify-between border-t px-3 py-2.5 text-left text-xs"
              style={{ borderColor: borderCol }}
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <Link2 className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                <span>Open document link</span>
              </span>
              <span className="text-[10px]" style={{ color: theme.muted }}>
                https://
              </span>
            </button>
            {!isInstalled && (isInstallable || isIOS) && (
              <button
                type="button"
                onClick={() => {
                  if (isInstallable) void install();
                  else setShowIOSGuide((v) => !v);
                }}
                className="flex w-full items-center justify-between border-t px-3 py-2.5 text-left text-xs"
                style={{ borderColor: borderCol }}
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <Smartphone className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  <span>{isIOS ? 'Add to Home Screen' : 'Install Android app'}</span>
                </span>
                <span className="text-[10px] font-semibold" style={{ color: theme.accent }}>
                  Install
                </span>
              </button>
            )}
            {showIOSGuide && isIOS && !isInstalled && (
              <p
                className="border-t px-3 py-2 text-[10px] leading-relaxed"
                style={{ borderColor: borderCol, color: theme.muted }}
              >
                Tap Safari&apos;s Share button, then choose &ldquo;Add to Home Screen&rdquo;.
              </p>
            )}
          </div>
        </SectionBox>

        {/* 4. Reset to defaults */}
        <SectionBox
          title="Default settings"
          subtitle="Current reading setup is saved as default"
          icon={<RotateCcw className="h-4 w-4" />}
          iconColor={theme.accent}
          iconBgLight={theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}
          iconBgDark="rgba(255,255,255,0.08)"
          theme={theme}
        >
          <button
            type="button"
            onClick={() => {
              onResetSettings();
              setResetNotice(true);
              window.setTimeout(() => setResetNotice(false), 2200);
            }}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-transform active:scale-95"
            style={{
              backgroundColor: inputBg,
              borderColor: theme.accent,
              color: theme.accent,
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{resetNotice ? 'Default settings restored' : 'Reset to default'}</span>
          </button>
        </SectionBox>
      </div>

      {/* Explicit Confirmation Dialog for deleting Drive files */}
      {confirmDeleteFile && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Drive file deletion"
          onClick={() => setConfirmDeleteFile(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[280px] rounded-2xl border p-4 shadow-xl"
            style={{
              backgroundColor: theme.isDark ? '#151518' : theme.bg,
              borderColor: borderCol,
              color: theme.text,
            }}
          >
            <h3 className="font-display text-sm font-semibold">Delete from Google Drive?</h3>
            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: theme.muted }}>
              Remove “{confirmDeleteFile.name}” permanently from your Google Drive?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteFile(null)}
                className="rounded-xl px-3 py-1.5 text-xs font-medium opacity-75"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteDriveFile()}
                className="rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-medium text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
